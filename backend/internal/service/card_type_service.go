package service

import (
	"errors"
	"memflow-backend/internal/model"
	"memflow-backend/internal/repository"
	"strings"
)

type CardTypeService struct {
	repo *repository.CardTypeRepository
}

func NewCardTypeService(repo *repository.CardTypeRepository) *CardTypeService {
	return &CardTypeService{repo: repo}
}

func defaultCardTypesForUser(userID uint) []model.CardType {
	return []model.CardType{
		{
			UserID: userID,
			Name:   "单词卡",
			Prompt: "请生成单词记忆卡片：front 放英文单词或词组，back 使用 Markdown 包含音标、词性、中文释义以及 1~2 句地道双语例句。",
		},
		{
			UserID: userID,
			Name:   "知识点卡",
			Prompt: "请生成知识点记忆卡片：front 放核心概念或术语名称，back 使用 Markdown 条理清晰地列出核心原理、关键要点与典型示例。",
		},
		{
			UserID: userID,
			Name:   "问答题",
			Prompt: "请生成问答记忆卡片：front 放一个具体、有思考价值的问题，back 放完整、准确的解答与要点解析。",
		},
	}
}

func (s *CardTypeService) List(userID uint) ([]model.CardType, error) {
	items, err := s.repo.ListByUser(userID)
	if err != nil {
		return nil, err
	}
	if len(items) == 0 {
		defaults := defaultCardTypesForUser(userID)
		if err := s.repo.CreateBatch(defaults); err != nil {
			return nil, err
		}
		return s.repo.ListByUser(userID)
	}
	return items, nil
}

func (s *CardTypeService) Create(userID uint, name, prompt string) (*model.CardType, error) {
	name = strings.TrimSpace(name)
	prompt = strings.TrimSpace(prompt)
	if name == "" {
		return nil, errors.New("卡片类型名称不能为空")
	}
	ct := &model.CardType{
		UserID: userID,
		Name:   name,
		Prompt: prompt,
	}
	if err := s.repo.Create(ct); err != nil {
		return nil, err
	}
	return ct, nil
}

func (s *CardTypeService) Update(userID, id uint, name, prompt string) (*model.CardType, error) {
	ct, err := s.repo.FindByIDAndUser(id, userID)
	if err != nil {
		return nil, errors.New("卡片类型不存在")
	}
	name = strings.TrimSpace(name)
	if name == "" {
		return nil, errors.New("卡片类型名称不能为空")
	}
	ct.Name = name
	ct.Prompt = strings.TrimSpace(prompt)
	if err := s.repo.Update(ct); err != nil {
		return nil, err
	}
	return ct, nil
}

func (s *CardTypeService) Delete(userID, id uint) error {
	if _, err := s.repo.FindByIDAndUser(id, userID); err != nil {
		return errors.New("卡片类型不存在")
	}
	return s.repo.Delete(id, userID)
}

func (s *CardTypeService) ResetDefaults(userID uint) ([]model.CardType, error) {
	defaults := defaultCardTypesForUser(userID)
	if err := s.repo.ReplaceForUser(userID, defaults); err != nil {
		return nil, err
	}
	return s.repo.ListByUser(userID)
}
