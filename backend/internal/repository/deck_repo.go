package repository

import (
	"memflow-backend/internal/model"

	"gorm.io/gorm"
)

type DeckRepository struct {
	db *gorm.DB
}

func NewDeckRepository(db *gorm.DB) *DeckRepository {
	return &DeckRepository{db: db}
}

func (r *DeckRepository) Create(deck *model.Deck) error {
	return r.db.Create(deck).Error
}

func (r *DeckRepository) Update(deck *model.Deck) error {
	return r.db.Save(deck).Error
}

func (r *DeckRepository) FindByIDAndUser(id, userID uint) (*model.Deck, error) {
	var deck model.Deck
	if err := r.db.Where("id = ? AND user_id = ?", id, userID).First(&deck).Error; err != nil {
		return nil, err
	}
	return &deck, nil
}

func (r *DeckRepository) ListByUser(userID uint) ([]model.Deck, error) {
	var decks []model.Deck
	if err := r.db.Where("user_id = ?", userID).Order("created_at ASC").Find(&decks).Error; err != nil {
		return nil, err
	}
	return decks, nil
}

func (r *DeckRepository) DeleteByIDs(userID uint, deckIDs []uint) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ? AND deck_id IN ?", userID, deckIDs).Delete(&model.StudyLog{}).Error; err != nil {
			return err
		}
		if err := tx.Where("user_id = ? AND deck_id IN ?", userID, deckIDs).Delete(&model.Card{}).Error; err != nil {
			return err
		}
		return tx.Where("user_id = ? AND id IN ?", userID, deckIDs).Delete(&model.Deck{}).Error
	})
}
