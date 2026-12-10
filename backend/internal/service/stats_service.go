package service

import (
	"memflow-backend/internal/repository"
	"time"
)

type OverviewStats struct {
	TotalDecks      int                        `json:"total_decks"`
	TotalCards      int64                      `json:"total_cards"`
	NewCards        int64                      `json:"new_cards"`
	ReviewDueCards  int64                      `json:"review_due_cards"`
	TodayStudied    int64                      `json:"today_studied"`
	TodayReviewed   int64                      `json:"today_reviewed"`
	Heatmap         []repository.DailyActivity `json:"heatmap"`
}

type StatsService struct {
	deckRepo     *repository.DeckRepository
	cardRepo     *repository.CardRepository
	studyLogRepo *repository.StudyLogRepository
}

func NewStatsService(
	deckRepo *repository.DeckRepository,
	cardRepo *repository.CardRepository,
	studyLogRepo *repository.StudyLogRepository,
) *StatsService {
	return &StatsService{
		deckRepo:     deckRepo,
		cardRepo:     cardRepo,
		studyLogRepo: studyLogRepo,
	}
}

func (s *StatsService) GetOverview(userID uint) (*OverviewStats, error) {
	decks, err := s.deckRepo.ListByUser(userID)
	if err != nil {
		return nil, err
	}
	cardStats, err := s.cardRepo.StatsByUser(userID)
	if err != nil {
		return nil, err
	}

	var totalCards, newCards, reviewDue int64
	for _, st := range cardStats {
		totalCards += st.TotalCount
		newCards += st.NewCount
		reviewDue += st.ReviewDueCount
	}

	todayStr := time.Now().Format("2006-01-02")
	todayCounts, err := s.studyLogRepo.CountTodayByDeck(userID, todayStr)
	if err != nil {
		return nil, err
	}
	var todayStudied, todayReviewed int64
	for _, row := range todayCounts {
		if row.Mode == "study" {
			todayStudied += row.Count
		} else {
			todayReviewed += row.Count
		}
	}

	startDate := time.Now().AddDate(0, 0, -13).Format("2006-01-02")
	heatmap, err := s.studyLogRepo.DailyHeatmap(userID, startDate)
	if err != nil {
		return nil, err
	}

	return &OverviewStats{
		TotalDecks:     len(decks),
		TotalCards:     totalCards,
		NewCards:       newCards,
		ReviewDueCards: reviewDue,
		TodayStudied:   todayStudied,
		TodayReviewed:  todayReviewed,
		Heatmap:        heatmap,
	}, nil
}
