package service

import (
	"encoding/json"
	"errors"
	"memflow-backend/internal/model"
	"memflow-backend/internal/repository"
	"strings"
	"time"
)

// DeckNode represents a deck in the hierarchical tree with card & daily progress counts.
type DeckNode struct {
	ID               uint                   `json:"id"`
	UserID           uint                   `json:"user_id"`
	ParentID         *uint                  `json:"parent_id"`
	Name             string                 `json:"name"`
	Description      string                 `json:"description"`
	DailyNewLimit    int                    `json:"daily_new_limit"`
	DailyReviewLimit int                    `json:"daily_review_limit"`
	SortOrder        string                 `json:"sort_order"`
	StudySortOrder   string                 `json:"study_sort_order"`
	ReviewSortOrder  string                 `json:"review_sort_order"`
	IntervalOptions  []model.IntervalOption `json:"interval_options"`
	TotalCount       int64                  `json:"total_count"`
	NewCount         int64                  `json:"new_count"`
	ReviewDueCount   int64                  `json:"review_due_count"`
	TodayNewDone     int64                  `json:"today_new_done"`
	TodayReviewDone  int64                  `json:"today_review_done"`
	Children         []*DeckNode            `json:"children"`
	CreatedAt        time.Time              `json:"created_at"`
}

type DeckInput struct {
	Name             string                 `json:"name"`
	Description      string                 `json:"description"`
	ParentID         *uint                  `json:"parent_id"`
	DailyNewLimit    *int                   `json:"daily_new_limit"`
	DailyReviewLimit *int                   `json:"daily_review_limit"`
	SortOrder        string                 `json:"sort_order"`
	StudySortOrder   string                 `json:"study_sort_order"`
	ReviewSortOrder  string                 `json:"review_sort_order"`
	IntervalOptions  []model.IntervalOption `json:"interval_options"`
	SaveAsDefault    bool                   `json:"save_as_default"`
}

type DeckService struct {
	deckRepo     *repository.DeckRepository
	cardRepo     *repository.CardRepository
	studyLogRepo *repository.StudyLogRepository
	userRepo     *repository.UserRepository
}

func NewDeckService(
	deckRepo *repository.DeckRepository,
	cardRepo *repository.CardRepository,
	studyLogRepo *repository.StudyLogRepository,
	userRepo *repository.UserRepository,
) *DeckService {
	return &DeckService{
		deckRepo:     deckRepo,
		cardRepo:     cardRepo,
		studyLogRepo: studyLogRepo,
		userRepo:     userRepo,
	}
}

func (s *DeckService) Create(userID uint, input DeckInput) (*DeckNode, error) {
	name := strings.TrimSpace(input.Name)
	if name == "" {
		return nil, errors.New("卡组名称不能为空")
	}
	if input.ParentID != nil {
		if _, err := s.deckRepo.FindByIDAndUser(*input.ParentID, userID); err != nil {
			return nil, errors.New("父卡组不存在")
		}
	}

	userDefaults, _ := s.GetDefaultSettings(userID)

	dailyNew := userDefaults.DailyNewLimit
	if input.DailyNewLimit != nil && *input.DailyNewLimit > 0 {
		dailyNew = *input.DailyNewLimit
	}
	dailyReview := userDefaults.DailyReviewLimit
	if input.DailyReviewLimit != nil && *input.DailyReviewLimit > 0 {
		dailyReview = *input.DailyReviewLimit
	}

	studySort := userDefaults.StudySortOrder
	if input.StudySortOrder != "" {
		studySort = normalizeStudySortOrder(input.StudySortOrder)
	} else if input.SortOrder != "" {
		studySort = normalizeStudySortOrder(input.SortOrder)
	}

	reviewSort := userDefaults.ReviewSortOrder
	if input.ReviewSortOrder != "" {
		reviewSort = normalizeReviewSortOrder(input.ReviewSortOrder)
	} else if input.SortOrder != "" {
		reviewSort = normalizeReviewSortOrder(input.SortOrder)
	}

	opts := userDefaults.IntervalOptions
	if len(input.IntervalOptions) > 0 {
		opts = normalizeIntervalOptions(input.IntervalOptions)
	}
	optsJSON, _ := json.Marshal(opts)

	deck := &model.Deck{
		UserID:           userID,
		ParentID:         input.ParentID,
		Name:             name,
		Description:      strings.TrimSpace(input.Description),
		DailyNewLimit:    dailyNew,
		DailyReviewLimit: dailyReview,
		SortOrder:        studySort,
		StudySortOrder:   studySort,
		ReviewSortOrder:  reviewSort,
		IntervalOptions:  string(optsJSON),
	}
	if err := s.deckRepo.Create(deck); err != nil {
		return nil, err
	}
	if input.SaveAsDefault {
		_ = s.SaveDefaultSettings(userID, model.UserDefaultDeckSettings{
			DailyNewLimit:    dailyNew,
			DailyReviewLimit: dailyReview,
			StudySortOrder:   studySort,
			ReviewSortOrder:  reviewSort,
			IntervalOptions:  opts,
		})
	}
	return deckToNode(deck), nil
}

func (s *DeckService) Update(userID, deckID uint, input DeckInput) (*DeckNode, error) {
	deck, err := s.deckRepo.FindByIDAndUser(deckID, userID)
	if err != nil {
		return nil, errors.New("卡组不存在")
	}

	if name := strings.TrimSpace(input.Name); name != "" {
		deck.Name = name
	}
	deck.Description = strings.TrimSpace(input.Description)

	if input.ParentID != nil {
		if *input.ParentID == deckID {
			return nil, errors.New("卡组不能设为自己的子卡组")
		}
		// Prevent cycle: ensure new parent is not a descendant of deckID.
		descendants, err := s.GetDescendantIDs(userID, deckID)
		if err != nil {
			return nil, err
		}
		for _, id := range descendants {
			if id == *input.ParentID {
				return nil, errors.New("不能将卡组移动到其子卡组下")
			}
		}
		deck.ParentID = input.ParentID
	}

	if input.DailyNewLimit != nil && *input.DailyNewLimit > 0 {
		deck.DailyNewLimit = *input.DailyNewLimit
	}
	if input.DailyReviewLimit != nil && *input.DailyReviewLimit > 0 {
		deck.DailyReviewLimit = *input.DailyReviewLimit
	}
	if input.SortOrder != "" {
		deck.SortOrder = normalizeStudySortOrder(input.SortOrder)
	}
	if input.StudySortOrder != "" {
		deck.StudySortOrder = normalizeStudySortOrder(input.StudySortOrder)
	}
	if input.ReviewSortOrder != "" {
		deck.ReviewSortOrder = normalizeReviewSortOrder(input.ReviewSortOrder)
	}
	if len(input.IntervalOptions) > 0 {
		opts := normalizeIntervalOptions(input.IntervalOptions)
		optsJSON, _ := json.Marshal(opts)
		deck.IntervalOptions = string(optsJSON)
	}

	if err := s.deckRepo.Update(deck); err != nil {
		return nil, err
	}
	if input.SaveAsDefault {
		_ = s.SaveDefaultSettings(userID, model.UserDefaultDeckSettings{
			DailyNewLimit:    deck.DailyNewLimit,
			DailyReviewLimit: deck.DailyReviewLimit,
			StudySortOrder:   deck.EffectiveStudySortOrder(),
			ReviewSortOrder:  deck.EffectiveReviewSortOrder(),
			IntervalOptions:  deck.ParseIntervalOptions(),
		})
	}
	return deckToNode(deck), nil
}

func (s *DeckService) GetDefaultSettings(userID uint) (model.UserDefaultDeckSettings, error) {
	if s.userRepo == nil {
		var u model.User
		return u.ParseDefaultDeckSettings(), nil
	}
	user, err := s.userRepo.FindByID(userID)
	if err != nil {
		var u model.User
		return u.ParseDefaultDeckSettings(), err
	}
	return user.ParseDefaultDeckSettings(), nil
}

func (s *DeckService) SaveDefaultSettings(userID uint, cfg model.UserDefaultDeckSettings) error {
	if s.userRepo == nil {
		return nil
	}
	if cfg.DailyNewLimit <= 0 {
		cfg.DailyNewLimit = 20
	}
	if cfg.DailyReviewLimit <= 0 {
		cfg.DailyReviewLimit = 50
	}
	cfg.StudySortOrder = normalizeStudySortOrder(cfg.StudySortOrder)
	cfg.ReviewSortOrder = normalizeReviewSortOrder(cfg.ReviewSortOrder)
	cfg.IntervalOptions = normalizeIntervalOptions(cfg.IntervalOptions)
	raw, err := json.Marshal(cfg)
	if err != nil {
		return err
	}
	return s.userRepo.UpdateDefaultDeckSettings(userID, string(raw))
}

func (s *DeckService) Delete(userID, deckID uint) error {
	if _, err := s.deckRepo.FindByIDAndUser(deckID, userID); err != nil {
		return errors.New("卡组不存在")
	}
	ids, err := s.GetDescendantIDs(userID, deckID)
	if err != nil {
		return err
	}
	return s.deckRepo.DeleteByIDs(userID, ids)
}

func (s *DeckService) GetTree(userID uint) ([]*DeckNode, error) {
	decks, err := s.deckRepo.ListByUser(userID)
	if err != nil {
		return nil, err
	}
	cardStats, err := s.cardRepo.StatsByUser(userID)
	if err != nil {
		return nil, err
	}
	todayStr := time.Now().Format("2006-01-02")
	todayCounts, err := s.studyLogRepo.CountTodayByDeck(userID, todayStr)
	if err != nil {
		return nil, err
	}

	todayNewMap := make(map[uint]int64)
	todayReviewMap := make(map[uint]int64)
	for _, row := range todayCounts {
		if row.Mode == "study" {
			todayNewMap[row.DeckID] += row.Count
		} else {
			todayReviewMap[row.DeckID] += row.Count
		}
	}

	return BuildDeckTree(decks, cardStats, todayNewMap, todayReviewMap), nil
}

// GetDescendantIDs returns the deckID itself plus all nested child deck IDs.
func (s *DeckService) GetDescendantIDs(userID, deckID uint) ([]uint, error) {
	decks, err := s.deckRepo.ListByUser(userID)
	if err != nil {
		return nil, err
	}
	return CollectDescendantIDs(decks, deckID), nil
}

// BuildDeckTree constructs a nested tree of DeckNodes from flat DB rows.
func BuildDeckTree(
	decks []model.Deck,
	cardStats map[uint]repository.DeckCardStats,
	todayNewMap map[uint]int64,
	todayReviewMap map[uint]int64,
) []*DeckNode {
	nodeMap := make(map[uint]*DeckNode, len(decks))
	for i := range decks {
		d := &decks[i]
		node := deckToNode(d)
		if st, ok := cardStats[d.ID]; ok {
			node.TotalCount = st.TotalCount
			node.NewCount = st.NewCount
			node.ReviewDueCount = st.ReviewDueCount
		}
		node.TodayNewDone = todayNewMap[d.ID]
		node.TodayReviewDone = todayReviewMap[d.ID]
		nodeMap[d.ID] = node
	}

	roots := make([]*DeckNode, 0)
	for i := range decks {
		d := &decks[i]
		node := nodeMap[d.ID]
		if d.ParentID != nil {
			if parent, ok := nodeMap[*d.ParentID]; ok {
				parent.Children = append(parent.Children, node)
				continue
			}
		}
		roots = append(roots, node)
	}
	for _, root := range roots {
		rollupDeckCounts(root)
	}
	return roots
}

func rollupDeckCounts(node *DeckNode) {
	for _, child := range node.Children {
		rollupDeckCounts(child)
		node.TotalCount += child.TotalCount
		node.NewCount += child.NewCount
		node.ReviewDueCount += child.ReviewDueCount
	}
}

// CollectDescendantIDs performs BFS over flat decks to gather deckID and all its descendants.
func CollectDescendantIDs(decks []model.Deck, rootID uint) []uint {
	childrenMap := make(map[uint][]uint)
	for _, d := range decks {
		if d.ParentID != nil {
			childrenMap[*d.ParentID] = append(childrenMap[*d.ParentID], d.ID)
		}
	}

	result := []uint{rootID}
	queue := []uint{rootID}
	for len(queue) > 0 {
		curr := queue[0]
		queue = queue[1:]
		for _, childID := range childrenMap[curr] {
			result = append(result, childID)
			queue = append(queue, childID)
		}
	}
	return result
}

func deckToNode(d *model.Deck) *DeckNode {
	return &DeckNode{
		ID:               d.ID,
		UserID:           d.UserID,
		ParentID:         d.ParentID,
		Name:             d.Name,
		Description:      d.Description,
		DailyNewLimit:    d.DailyNewLimit,
		DailyReviewLimit: d.DailyReviewLimit,
		SortOrder:        d.EffectiveStudySortOrder(),
		StudySortOrder:   d.EffectiveStudySortOrder(),
		ReviewSortOrder:  d.EffectiveReviewSortOrder(),
		IntervalOptions:  d.ParseIntervalOptions(),
		Children:         make([]*DeckNode, 0),
		CreatedAt:        d.CreatedAt,
	}
}

func normalizeStudySortOrder(s string) string {
	switch s {
	case model.SortCreatedDesc, model.SortCreatedAsc, model.SortRandom, model.SortStudyCountDesc, model.SortStudyCountAsc:
		return s
	default:
		return model.SortCreatedDesc
	}
}

func normalizeReviewSortOrder(s string) string {
	switch s {
	case model.SortCreatedDesc, model.SortCreatedAsc, model.SortRandom, model.SortStudyCountDesc, model.SortStudyCountAsc, model.SortLastStudiedDesc, model.SortLastStudiedAsc:
		return s
	default:
		return model.SortLastStudiedAsc
	}
}

func normalizeIntervalOptions(opts []model.IntervalOption) []model.IntervalOption {
	valid := make([]model.IntervalOption, 0, len(opts))
	for _, o := range opts {
		label := strings.TrimSpace(o.Label)
		if label == "" || o.Minutes <= 0 {
			continue
		}
		valid = append(valid, model.IntervalOption{
			Label:   label,
			Minutes: o.Minutes,
		})
	}
	if len(valid) == 0 {
		return model.DefaultIntervalOptions()
	}
	return valid
}
