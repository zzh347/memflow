package service

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"memflow-backend/internal/model"
	"memflow-backend/internal/repository"
	"net/http"
	"regexp"
	"strings"
	"time"
)

type AgentMessage struct {
	Role      string `json:"role"`
	Content   string `json:"content"`
	Timestamp string `json:"timestamp"`
}

type AgentSessionPayload struct {
	SessionID string         `json:"session_id"`
	WorkDir   string         `json:"work_dir"`
	Messages  []AgentMessage `json:"messages"`
}

type GeneratedCard struct {
	Front    string `json:"front"`
	Back     string `json:"back"`
	CardType string `json:"card_type"`
}

type AIChatResponse struct {
	SessionID      string          `json:"session_id"`
	AssistantReply string          `json:"assistant_reply"`
	Summary        string          `json:"summary"`
	GeneratedCards []GeneratedCard `json:"generated_cards"`
	Messages       []AgentMessage  `json:"messages"`
}

type AIService struct {
	agentURL      string
	httpClient    *http.Client
	aiSessionRepo *repository.AISessionRepository
}

func NewAIService(agentURL string, aiSessionRepo *repository.AISessionRepository) *AIService {
	return &AIService{
		agentURL:      strings.TrimRight(agentURL, "/"),
		httpClient:    &http.Client{Timeout: 120 * time.Second},
		aiSessionRepo: aiSessionRepo,
	}
}

func (s *AIService) CheckHealth() bool {
	client := &http.Client{Timeout: 3 * time.Second}
	resp, err := client.Get(s.agentURL + "/health")
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return resp.StatusCode == http.StatusOK
}

func (s *AIService) CreateSession(userID uint, title string) (*model.AISession, error) {
	payload, _ := json.Marshal(map[string]string{})
	resp, err := s.httpClient.Post(s.agentURL+"/chat/create", "application/json", bytes.NewReader(payload))
	if err != nil {
		return nil, fmt.Errorf("连接 ZPure Agent 失败: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("ZPure Agent 创建会话失败 (%d): %s", resp.StatusCode, string(body))
	}

	var res struct {
		SessionID string `json:"session_id"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, err
	}

	if strings.TrimSpace(title) == "" {
		title = "AI 制卡对话"
	}
	record := &model.AISession{
		UserID:         userID,
		AgentSessionID: res.SessionID,
		Title:          strings.TrimSpace(title),
	}
	if err := s.aiSessionRepo.Create(record); err != nil {
		return nil, err
	}
	return record, nil
}

func (s *AIService) ListSessions(userID uint) ([]model.AISession, error) {
	return s.aiSessionRepo.ListByUser(userID)
}

func (s *AIService) GetSession(userID uint, agentSessionID string) (*AIChatResponse, error) {
	if _, err := s.aiSessionRepo.FindByAgentSessionIDAndUser(agentSessionID, userID); err != nil {
		return nil, errors.New("AI 会话不存在")
	}

	resp, err := s.httpClient.Get(s.agentURL + "/session/" + agentSessionID)
	if err != nil {
		return nil, fmt.Errorf("获取 ZPure Agent 会话失败: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("ZPure Agent 返回错误 (%d): %s", resp.StatusCode, string(body))
	}

	var sessionData AgentSessionPayload
	if err := json.NewDecoder(resp.Body).Decode(&sessionData); err != nil {
		return nil, err
	}
	return buildAIChatResponse(sessionData), nil
}

func (s *AIService) Chat(userID uint, agentSessionID, message string) (*AIChatResponse, error) {
	if strings.TrimSpace(message) == "" {
		return nil, errors.New("消息内容不能为空")
	}
	if _, err := s.aiSessionRepo.FindByAgentSessionIDAndUser(agentSessionID, userID); err != nil {
		return nil, errors.New("AI 会话不存在")
	}

	payload, _ := json.Marshal(map[string]string{"message": message})
	resp, err := s.httpClient.Post(s.agentURL+"/chat/"+agentSessionID, "application/json", bytes.NewReader(payload))
	if err != nil {
		return nil, fmt.Errorf("调用 ZPure Agent 失败: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("ZPure Agent 对话失败 (%d): %s", resp.StatusCode, string(body))
	}

	var sessionData AgentSessionPayload
	if err := json.NewDecoder(resp.Body).Decode(&sessionData); err != nil {
		return nil, err
	}
	return buildAIChatResponse(sessionData), nil
}

func (s *AIService) Retry(userID uint, agentSessionID string) (*AIChatResponse, error) {
	if _, err := s.aiSessionRepo.FindByAgentSessionIDAndUser(agentSessionID, userID); err != nil {
		return nil, errors.New("AI 会话不存在")
	}

	resp, err := s.httpClient.Post(s.agentURL+"/chat/"+agentSessionID+"/retry", "application/json", nil)
	if err != nil {
		return nil, fmt.Errorf("重试 ZPure Agent 失败: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("ZPure Agent 重试失败 (%d): %s", resp.StatusCode, string(body))
	}

	var sessionData AgentSessionPayload
	if err := json.NewDecoder(resp.Body).Decode(&sessionData); err != nil {
		return nil, err
	}
	return buildAIChatResponse(sessionData), nil
}

var generateCardsResultRegex = regexp.MustCompile("(?s)```generate_cards-result\\s*\\n(.*?)\\n```")

func buildAIChatResponse(sessionData AgentSessionPayload) *AIChatResponse {
	var assistantReply string
	var summary string
	var latestCards []GeneratedCard

	visibleMsgs := make([]AgentMessage, 0, len(sessionData.Messages))
	for _, msg := range sessionData.Messages {
		if msg.Role == "system" {
			continue
		}
		visibleMsgs = append(visibleMsgs, msg)

		if msg.Role == "ai" {
			assistantReply = msg.Content
		}
		if msg.Role == "agent" {
			matches := generateCardsResultRegex.FindAllStringSubmatch(msg.Content, -1)
			for _, m := range matches {
				if len(m) < 2 {
					continue
				}
				var parsed struct {
					Cards   []GeneratedCard `json:"cards"`
					Summary string          `json:"summary"`
					Error   *string         `json:"error"`
				}
				if err := json.Unmarshal([]byte(m[1]), &parsed); err == nil && len(parsed.Cards) > 0 {
					latestCards = parsed.Cards
					summary = parsed.Summary
				}
			}
		}
	}

	if latestCards == nil {
		latestCards = make([]GeneratedCard, 0)
	}

	return &AIChatResponse{
		SessionID:      sessionData.SessionID,
		AssistantReply: assistantReply,
		Summary:        summary,
		GeneratedCards: latestCards,
		Messages:       visibleMsgs,
	}
}
