package repository

import (
	"memflow-backend/internal/model"

	"gorm.io/gorm"
)

type DailyDeckCount struct {
	DeckID uint
	Mode   string
	Count  int64
}

type DailyActivity struct {
	Date        string `json:"date"`
	StudyCount  int64  `json:"study_count"`
	ReviewCount int64  `json:"review_count"`
	TotalCount  int64  `json:"total_count"`
}

type StudyLogRepository struct {
	db *gorm.DB
}

func NewStudyLogRepository(db *gorm.DB) *StudyLogRepository {
	return &StudyLogRepository{db: db}
}

func (r *StudyLogRepository) Create(log *model.StudyLog) error {
	return r.db.Create(log).Error
}

func (r *StudyLogRepository) CountTodayByDeck(userID uint, dateStr string) ([]DailyDeckCount, error) {
	var rows []DailyDeckCount
	err := r.db.Model(&model.StudyLog{}).
		Select("deck_id, mode, COUNT(*) AS count").
		Where("user_id = ? AND studied_date = ?", userID, dateStr).
		Group("deck_id, mode").
		Scan(&rows).Error
	return rows, err
}

func (r *StudyLogRepository) CountTodayByDecksAndMode(userID uint, deckIDs []uint, mode, dateStr string) (int64, error) {
	var count int64
	err := r.db.Model(&model.StudyLog{}).
		Where("user_id = ? AND deck_id IN ? AND mode = ? AND studied_date = ?", userID, deckIDs, mode, dateStr).
		Count(&count).Error
	return count, err
}

func (r *StudyLogRepository) DailyHeatmap(userID uint, startDate string) ([]DailyActivity, error) {
	type row struct {
		StudiedDate string
		Mode        string
		Count       int64
	}
	var rows []row
	err := r.db.Model(&model.StudyLog{}).
		Select("studied_date, mode, COUNT(*) AS count").
		Where("user_id = ? AND studied_date >= ?", userID, startDate).
		Group("studied_date, mode").
		Order("studied_date ASC").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}

	byDate := make(map[string]*DailyActivity)
	for _, r := range rows {
		entry, ok := byDate[r.StudiedDate]
		if !ok {
			entry = &DailyActivity{Date: r.StudiedDate}
			byDate[r.StudiedDate] = entry
		}
		if r.Mode == "study" {
			entry.StudyCount += r.Count
		} else {
			entry.ReviewCount += r.Count
		}
		entry.TotalCount += r.Count
	}

	result := make([]DailyActivity, 0, len(byDate))
	for _, v := range byDate {
		result = append(result, *v)
	}
	return result, nil
}
