package repository

import (
	"memflow-backend/internal/model"

	"gorm.io/gorm"
)

type AISessionRepository struct {
	db *gorm.DB
}

func NewAISessionRepository(db *gorm.DB) *AISessionRepository {
	return &AISessionRepository{db: db}
}

func (r *AISessionRepository) Create(s *model.AISession) error {
	return r.db.Create(s).Error
}

func (r *AISessionRepository) FindByAgentSessionIDAndUser(agentSessionID string, userID uint) (*model.AISession, error) {
	var s model.AISession
	if err := r.db.Where("agent_session_id = ? AND user_id = ?", agentSessionID, userID).First(&s).Error; err != nil {
		return nil, err
	}
	return &s, nil
}

func (r *AISessionRepository) ListByUser(userID uint) ([]model.AISession, error) {
	var sessions []model.AISession
	if err := r.db.Where("user_id = ?", userID).Order("updated_at DESC").Find(&sessions).Error; err != nil {
		return nil, err
	}
	return sessions, nil
}

func (r *AISessionRepository) UpdateTitle(agentSessionID string, userID uint, title string) error {
	return r.db.Model(&model.AISession{}).
		Where("agent_session_id = ? AND user_id = ?", agentSessionID, userID).
		Update("title", title).Error
}
