package repository

import (
	"memflow-backend/internal/model"
	"time"

	"gorm.io/gorm"
)

// DeckCardStats holds aggregated card counts per deck.
type DeckCardStats struct {
	DeckID         uint
	TotalCount     int64
	NewCount       int64
	ReviewDueCount int64
}

type CardRepository struct {
	db *gorm.DB
}

func NewCardRepository(db *gorm.DB) *CardRepository {
	return &CardRepository{db: db}
}

func (r *CardRepository) Create(card *model.Card) error {
	return r.db.Create(card).Error
}

func (r *CardRepository) CreateBatch(cards []model.Card) error {
	if len(cards) == 0 {
		return nil
	}
	return r.db.CreateInBatches(&cards, 100).Error
}

func (r *CardRepository) Update(card *model.Card) error {
	return r.db.Save(card).Error
}

func (r *CardRepository) FindByIDAndUser(id, userID uint) (*model.Card, error) {
	var card model.Card
	if err := r.db.Where("id = ? AND user_id = ?", id, userID).First(&card).Error; err != nil {
		return nil, err
	}
	return &card, nil
}

func (r *CardRepository) Delete(id, userID uint) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ? AND card_id = ?", userID, id).Delete(&model.StudyLog{}).Error; err != nil {
			return err
		}
		return tx.Where("id = ? AND user_id = ?", id, userID).Delete(&model.Card{}).Error
	})
}

func (r *CardRepository) ListByDecks(userID uint, deckIDs []uint, search, status string) ([]model.Card, error) {
	query := r.db.Where("user_id = ? AND deck_id IN ?", userID, deckIDs)
	if search != "" {
		like := "%" + search + "%"
		query = query.Where("(front LIKE ? OR back LIKE ?)", like, like)
	}
	switch status {
	case "new":
		query = query.Where("study_count = 0")
	case "review":
		query = query.Where("study_count > 0")
	}
	var cards []model.Card
	if err := query.Order("created_at DESC").Find(&cards).Error; err != nil {
		return nil, err
	}
	return cards, nil
}

func (r *CardRepository) GetQueue(userID uint, deckIDs []uint, mode, sortOrder string, limit int, includeAhead bool) ([]model.Card, error) {
	query := r.db.Where("user_id = ? AND deck_id IN ?", userID, deckIDs)
	if mode == "study" {
		query = query.Where("study_count = 0")
	} else {
		query = query.Where("study_count > 0")
		if !includeAhead {
			query = query.Where("next_review_at IS NULL OR next_review_at <= ?", time.Now())
		}
	}

	switch sortOrder {
	case model.SortCreatedAsc:
		query = query.Order("created_at ASC")
	case model.SortRandom:
		query = query.Order("RAND()")
	case model.SortStudyCountDesc:
		query = query.Order("study_count DESC, created_at DESC")
	case model.SortStudyCountAsc:
		query = query.Order("study_count ASC, created_at ASC")
	case model.SortLastStudiedDesc:
		query = query.Order("last_studied_at DESC, created_at DESC")
	case model.SortLastStudiedAsc:
		query = query.Order("last_studied_at ASC, created_at ASC")
	default:
		query = query.Order("created_at DESC")
	}

	if limit > 0 {
		query = query.Limit(limit)
	}

	var cards []model.Card
	if err := query.Find(&cards).Error; err != nil {
		return nil, err
	}
	return cards, nil
}

func (r *CardRepository) StatsByUser(userID uint) (map[uint]DeckCardStats, error) {
	var rows []DeckCardStats
	now := time.Now()
	err := r.db.Model(&model.Card{}).
		Select(
			"deck_id, COUNT(*) AS total_count, SUM(CASE WHEN study_count = 0 THEN 1 ELSE 0 END) AS new_count, SUM(CASE WHEN study_count > 0 AND (next_review_at IS NULL OR next_review_at <= ?) THEN 1 ELSE 0 END) AS review_due_count",
			now,
		).
		Where("user_id = ?", userID).
		Group("deck_id").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	result := make(map[uint]DeckCardStats, len(rows))
	for _, row := range rows {
		result[row.DeckID] = row
	}
	return result, nil
}
