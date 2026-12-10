package model

import (
	"encoding/json"
	"time"
)

// SortOrder constants for deck study/review ordering.
const (
	SortCreatedDesc     = "created_desc"
	SortCreatedAsc      = "created_asc"
	SortRandom          = "random"
	SortStudyCountDesc  = "study_count_desc"
	SortStudyCountAsc   = "study_count_asc"
	SortLastStudiedDesc = "last_studied_desc"
	SortLastStudiedAsc  = "last_studied_asc"
)

// IntervalOption defines a user-configurable fixed interval choice shown after flipping a card.
type IntervalOption struct {
	Label   string `json:"label"`
	Minutes int    `json:"minutes"`
}

// DefaultIntervalOptions returns the default interval choices for newly created decks.
func DefaultIntervalOptions() []IntervalOption {
	return []IntervalOption{
		{Label: "1分钟后", Minutes: 1},
		{Label: "10分钟后", Minutes: 10},
		{Label: "1天后", Minutes: 1440},
		{Label: "3天后", Minutes: 4320},
		{Label: "7天后", Minutes: 10080},
	}
}

// UserDefaultDeckSettings stores user-preferred defaults inherited by new decks.
type UserDefaultDeckSettings struct {
	DailyNewLimit    int              `json:"daily_new_limit"`
	DailyReviewLimit int              `json:"daily_review_limit"`
	StudySortOrder   string           `json:"study_sort_order"`
	ReviewSortOrder  string           `json:"review_sort_order"`
	IntervalOptions  []IntervalOption `json:"interval_options"`
}

// User represents a registered MemFlow account.
type User struct {
	ID                  uint      `gorm:"primaryKey" json:"id"`
	Username            string    `gorm:"size:64;uniqueIndex;not null" json:"username"`
	Email               string    `gorm:"size:128;uniqueIndex;not null" json:"email"`
	PasswordHash        string    `gorm:"size:255;not null" json:"-"`
	DefaultDeckSettings string    `gorm:"type:text" json:"-"`
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
}

// ParseDefaultDeckSettings returns the user's saved deck defaults or system defaults.
func (u *User) ParseDefaultDeckSettings() UserDefaultDeckSettings {
	fallback := UserDefaultDeckSettings{
		DailyNewLimit:    20,
		DailyReviewLimit: 50,
		StudySortOrder:   SortCreatedDesc,
		ReviewSortOrder:  SortLastStudiedAsc,
		IntervalOptions:  DefaultIntervalOptions(),
	}
	if u.DefaultDeckSettings == "" {
		return fallback
	}
	var cfg UserDefaultDeckSettings
	if err := json.Unmarshal([]byte(u.DefaultDeckSettings), &cfg); err != nil {
		return fallback
	}
	if cfg.DailyNewLimit <= 0 {
		cfg.DailyNewLimit = fallback.DailyNewLimit
	}
	if cfg.DailyReviewLimit <= 0 {
		cfg.DailyReviewLimit = fallback.DailyReviewLimit
	}
	if cfg.StudySortOrder == "" {
		cfg.StudySortOrder = fallback.StudySortOrder
	}
	if cfg.ReviewSortOrder == "" {
		cfg.ReviewSortOrder = fallback.ReviewSortOrder
	}
	if len(cfg.IntervalOptions) == 0 {
		cfg.IntervalOptions = fallback.IntervalOptions
	}
	return cfg
}

// Deck represents a hierarchical flashcard deck with per-deck learning settings.
type Deck struct {
	ID               uint      `gorm:"primaryKey" json:"id"`
	UserID           uint      `gorm:"index;not null" json:"user_id"`
	ParentID         *uint     `gorm:"index" json:"parent_id"`
	Name             string    `gorm:"size:128;not null" json:"name"`
	Description      string    `gorm:"size:512" json:"description"`
	DailyNewLimit    int       `gorm:"default:20;not null" json:"daily_new_limit"`
	DailyReviewLimit int       `gorm:"default:50;not null" json:"daily_review_limit"`
	SortOrder        string    `gorm:"size:32;default:'created_desc';not null" json:"sort_order"`
	StudySortOrder   string    `gorm:"size:32;default:'created_desc';not null" json:"study_sort_order"`
	ReviewSortOrder  string    `gorm:"size:32;default:'last_studied_asc';not null" json:"review_sort_order"`
	IntervalOptions  string    `gorm:"type:text;not null" json:"-"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

// EffectiveStudySortOrder returns study sort order with backward-compatible fallback.
func (d *Deck) EffectiveStudySortOrder() string {
	if d.StudySortOrder != "" {
		return d.StudySortOrder
	}
	if d.SortOrder != "" {
		return d.SortOrder
	}
	return SortCreatedDesc
}

// EffectiveReviewSortOrder returns review sort order with backward-compatible fallback.
func (d *Deck) EffectiveReviewSortOrder() string {
	if d.ReviewSortOrder != "" {
		return d.ReviewSortOrder
	}
	if d.SortOrder != "" {
		return d.SortOrder
	}
	return SortLastStudiedAsc
}

// ParseIntervalOptions decodes the JSON interval options or falls back to defaults.
func (d *Deck) ParseIntervalOptions() []IntervalOption {
	if d.IntervalOptions == "" {
		return DefaultIntervalOptions()
	}
	var opts []IntervalOption
	if err := json.Unmarshal([]byte(d.IntervalOptions), &opts); err != nil || len(opts) == 0 {
		return DefaultIntervalOptions()
	}
	return opts
}

// Card represents a two-sided flashcard: Front (卡头) and Back (卡面).
type Card struct {
	ID            uint       `gorm:"primaryKey" json:"id"`
	DeckID        uint       `gorm:"index;not null" json:"deck_id"`
	UserID        uint       `gorm:"index;not null" json:"user_id"`
	Front         string     `gorm:"type:text;not null" json:"front"`
	Back          string     `gorm:"type:text;not null" json:"back"`
	CardType      string     `gorm:"size:32;default:'general';not null" json:"card_type"`
	StudyCount    int        `gorm:"default:0;index;not null" json:"study_count"`
	NextReviewAt  *time.Time `gorm:"index" json:"next_review_at"`
	LastStudiedAt *time.Time `json:"last_studied_at"`
	CreatedAt     time.Time  `gorm:"index" json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

// StudyLog records each study or review action for daily limits and analytics.
type StudyLog struct {
	ID              uint      `gorm:"primaryKey" json:"id"`
	UserID          uint      `gorm:"index;not null" json:"user_id"`
	DeckID          uint      `gorm:"index;not null" json:"deck_id"`
	CardID          uint      `gorm:"index;not null" json:"card_id"`
	Mode            string    `gorm:"size:16;not null" json:"mode"` // "study" or "review"
	IntervalMinutes int       `gorm:"not null" json:"interval_minutes"`
	StudiedDate     string    `gorm:"size:10;index;not null" json:"studied_date"` // YYYY-MM-DD
	CreatedAt       time.Time `json:"created_at"`
}

// AISession maps a MemFlow user to a ZPure-Agent conversation session.
type AISession struct {
	ID             uint      `gorm:"primaryKey" json:"id"`
	UserID         uint      `gorm:"index;not null" json:"user_id"`
	AgentSessionID string    `gorm:"size:128;uniqueIndex;not null" json:"agent_session_id"`
	Title          string    `gorm:"size:128;default:'AI 制卡对话';not null" json:"title"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

// CardType stores a user's custom flashcard template type and AI prompt.
type CardType struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	UserID    uint      `gorm:"index;not null" json:"user_id"`
	Name      string    `gorm:"size:64;not null" json:"name"`
	Prompt    string    `gorm:"type:text;not null" json:"prompt"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
