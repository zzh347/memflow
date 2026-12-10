package repository

import (
	"memflow-backend/internal/model"

	"gorm.io/gorm"
)

type CardTypeRepository struct {
	db *gorm.DB
}

func NewCardTypeRepository(db *gorm.DB) *CardTypeRepository {
	return &CardTypeRepository{db: db}
}

func (r *CardTypeRepository) ListByUser(userID uint) ([]model.CardType, error) {
	var items []model.CardType
	if err := r.db.Where("user_id = ?", userID).Order("id ASC").Find(&items).Error; err != nil {
		return nil, err
	}
	return items, nil
}

func (r *CardTypeRepository) Create(ct *model.CardType) error {
	return r.db.Create(ct).Error
}

func (r *CardTypeRepository) CreateBatch(items []model.CardType) error {
	if len(items) == 0 {
		return nil
	}
	return r.db.Create(&items).Error
}

func (r *CardTypeRepository) FindByIDAndUser(id, userID uint) (*model.CardType, error) {
	var ct model.CardType
	if err := r.db.Where("id = ? AND user_id = ?", id, userID).First(&ct).Error; err != nil {
		return nil, err
	}
	return &ct, nil
}

func (r *CardTypeRepository) Update(ct *model.CardType) error {
	return r.db.Save(ct).Error
}

func (r *CardTypeRepository) Delete(id, userID uint) error {
	return r.db.Where("id = ? AND user_id = ?", id, userID).Delete(&model.CardType{}).Error
}

func (r *CardTypeRepository) ReplaceForUser(userID uint, items []model.CardType) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ?", userID).Delete(&model.CardType{}).Error; err != nil {
			return err
		}
		if len(items) == 0 {
			return nil
		}
		return tx.Create(&items).Error
	})
}
