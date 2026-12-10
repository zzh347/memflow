package service

import (
	"errors"
	"memflow-backend/internal/model"
	"memflow-backend/internal/repository"
	"strings"
	"time"
)

type CardInput struct {
	DeckID   uint   `json:"deck_id"`
	Front    string `json:"front"`
	Back     string `json:"back"`
	CardType string `json:"card_type"`
}

type BatchCardItem struct {
	Front    string `json:"front"`
	Back     string `json:"back"`
	CardType string `json:"card_type"`
}

type QueueResponse struct {
	Deck            *DeckNode    `json:"deck"`
	Mode            string       `json:"mode"`
	DailyLimit      int          `json:"daily_limit"`
	DoneToday       int64        `json:"done_today"`
	RemainingToday  int          `json:"remaining_today"`
	LimitReached    bool         `json:"limit_reached"`
	Cards           []model.Card `json:"cards"`
}

type CardService struct {
	cardRepo     *repository.CardRepository
	deckRepo     *repository.DeckRepository
	studyLogRepo *repository.StudyLogRepository
	deckService  *DeckService
}

func NewCardService(
	cardRepo *repository.CardRepository,
	deckRepo *repository.DeckRepository,
	studyLogRepo *repository.StudyLogRepository,
	deckService *DeckService,
) *CardService {
	return &CardService{
		cardRepo:     cardRepo,
		deckRepo:     deckRepo,
		studyLogRepo: studyLogRepo,
		deckService:  deckService,
	}
}

func (s *CardService) Create(userID uint, input CardInput) (*model.Card, error) {
	if _, err := s.deckRepo.FindByIDAndUser(input.DeckID, userID); err != nil {
		return nil, errors.New("目标卡组不存在")
	}
	front := strings.TrimSpace(input.Front)
	back := strings.TrimSpace(input.Back)
	if front == "" || back == "" {
		return nil, errors.New("卡头和卡面内容均不能为空")
	}
	cardType := strings.TrimSpace(input.CardType)
	if cardType == "" {
		cardType = "general"
	}

	card := &model.Card{
		DeckID:   input.DeckID,
		UserID:   userID,
		Front:    front,
		Back:     back,
		CardType: cardType,
	}
	if err := s.cardRepo.Create(card); err != nil {
		return nil, err
	}
	return card, nil
}

func (s *CardService) CreateBatch(userID, deckID uint, items []BatchCardItem) (int, error) {
	if _, err := s.deckRepo.FindByIDAndUser(deckID, userID); err != nil {
		return 0, errors.New("目标卡组不存在")
	}

	cards := make([]model.Card, 0, len(items))
	for _, item := range items {
		front := strings.TrimSpace(item.Front)
		back := strings.TrimSpace(item.Back)
		if front == "" || back == "" {
			continue
		}
		ct := strings.TrimSpace(item.CardType)
		if ct == "" {
			ct = "general"
		}
		cards = append(cards, model.Card{
			DeckID:   deckID,
			UserID:   userID,
			Front:    front,
			Back:     back,
			CardType: ct,
		})
	}
	if len(cards) == 0 {
		return 0, errors.New("没有可导入的有效卡片")
	}
	if err := s.cardRepo.CreateBatch(cards); err != nil {
		return 0, err
	}
	return len(cards), nil
}

func (s *CardService) Update(userID, cardID uint, input CardInput) (*model.Card, error) {
	card, err := s.cardRepo.FindByIDAndUser(cardID, userID)
	if err != nil {
		return nil, errors.New("卡片不存在")
	}
	if input.DeckID != 0 && input.DeckID != card.DeckID {
		if _, err := s.deckRepo.FindByIDAndUser(input.DeckID, userID); err != nil {
			return nil, errors.New("目标卡组不存在")
		}
		card.DeckID = input.DeckID
	}
	if front := strings.TrimSpace(input.Front); front != "" {
		card.Front = front
	}
	if back := strings.TrimSpace(input.Back); back != "" {
		card.Back = back
	}
	if ct := strings.TrimSpace(input.CardType); ct != "" {
		card.CardType = ct
	}
	if err := s.cardRepo.Update(card); err != nil {
		return nil, err
	}
	return card, nil
}

func (s *CardService) Delete(userID, cardID uint) error {
	if _, err := s.cardRepo.FindByIDAndUser(cardID, userID); err != nil {
		return errors.New("卡片不存在")
	}
	return s.cardRepo.Delete(cardID, userID)
}

func (s *CardService) ListByDeck(userID, deckID uint, includeChildren bool, search, status string) ([]model.Card, error) {
	if _, err := s.deckRepo.FindByIDAndUser(deckID, userID); err != nil {
		return nil, errors.New("卡组不存在")
	}
	deckIDs := []uint{deckID}
	if includeChildren {
		ids, err := s.deckService.GetDescendantIDs(userID, deckID)
		if err != nil {
			return nil, err
		}
		deckIDs = ids
	}
	return s.cardRepo.ListByDecks(userID, deckIDs, strings.TrimSpace(search), status)
}

func (s *CardService) GetQueue(userID, deckID uint, mode string, includeChildren, ignoreLimit, includeAhead bool) (*QueueResponse, error) {
	deck, err := s.deckRepo.FindByIDAndUser(deckID, userID)
	if err != nil {
		return nil, errors.New("卡组不存在")
	}

	deckIDs := []uint{deckID}
	if includeChildren {
		ids, err := s.deckService.GetDescendantIDs(userID, deckID)
		if err != nil {
			return nil, err
		}
		deckIDs = ids
	}

	dailyLimit := deck.DailyNewLimit
	sortOrder := deck.EffectiveStudySortOrder()
	if mode == "review" {
		dailyLimit = deck.DailyReviewLimit
		sortOrder = deck.EffectiveReviewSortOrder()
	}

	todayStr := time.Now().Format("2006-01-02")
	doneToday, err := s.studyLogRepo.CountTodayByDecksAndMode(userID, deckIDs, mode, todayStr)
	if err != nil {
		return nil, err
	}

	remaining := dailyLimit - int(doneToday)
	if remaining < 0 {
		remaining = 0
	}

	limitReached := !ignoreLimit && remaining == 0
	var cards []model.Card
	if limitReached {
		cards = make([]model.Card, 0)
	} else {
		fetchLimit := remaining
		if ignoreLimit {
			fetchLimit = 100
		}
		cards, err = s.cardRepo.GetQueue(userID, deckIDs, mode, sortOrder, fetchLimit, includeAhead)
		if err != nil {
			return nil, err
		}
	}

	return &QueueResponse{
		Deck:           deckToNode(deck),
		Mode:           mode,
		DailyLimit:     dailyLimit,
		DoneToday:      doneToday,
		RemainingToday: remaining,
		LimitReached:   limitReached,
		Cards:          cards,
	}, nil
}

func (s *CardService) RateCard(userID, cardID uint, intervalMinutes int) (*model.Card, error) {
	if intervalMinutes <= 0 {
		return nil, errors.New("间隔时间必须大于 0 分钟")
	}
	card, err := s.cardRepo.FindByIDAndUser(cardID, userID)
	if err != nil {
		return nil, errors.New("卡片不存在")
	}

	mode := "review"
	if card.StudyCount == 0 {
		mode = "study"
	}

	now := time.Now()
	nextReview := now.Add(time.Duration(intervalMinutes) * time.Minute)
	card.StudyCount++
	card.LastStudiedAt = &now
	card.NextReviewAt = &nextReview

	if err := s.cardRepo.Update(card); err != nil {
		return nil, err
	}

	_ = s.studyLogRepo.Create(&model.StudyLog{
		UserID:          userID,
		DeckID:          card.DeckID,
		CardID:          card.ID,
		Mode:            mode,
		IntervalMinutes: intervalMinutes,
		StudiedDate:     now.Format("2006-01-02"),
	})

	return card, nil
}
