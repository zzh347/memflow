package service

import (
	"memflow-backend/internal/model"
	"memflow-backend/internal/repository"
	"testing"
)

func TestBuildDeckTreeAndDescendants(t *testing.T) {
	p1 := uint(1)
	p2 := uint(2)
	decks := []model.Deck{
		{ID: 1, Name: "英语", DailyNewLimit: 20, DailyReviewLimit: 50},
		{ID: 2, Name: "四六级", ParentID: &p1},
		{ID: 3, Name: "核心词汇", ParentID: &p2},
		{ID: 4, Name: "计算机", DailyNewLimit: 10, DailyReviewLimit: 30},
	}

	cardStats := map[uint]repository.DeckCardStats{
		1: {DeckID: 1, TotalCount: 10, NewCount: 4, ReviewDueCount: 2},
		3: {DeckID: 3, TotalCount: 30, NewCount: 15, ReviewDueCount: 5},
	}

	tree := BuildDeckTree(decks, cardStats, map[uint]int64{1: 3}, map[uint]int64{3: 2})
	if len(tree) != 2 {
		t.Fatalf("expected 2 root decks, got %d", len(tree))
	}
	if len(tree[0].Children) != 1 || len(tree[0].Children[0].Children) != 1 {
		t.Fatalf("expected 3-level nested deck tree")
	}
	if tree[0].TodayNewDone != 3 {
		t.Fatalf("expected root TodayNewDone=3, got %d", tree[0].TodayNewDone)
	}
	if tree[0].TotalCount != 40 || tree[0].NewCount != 19 || tree[0].ReviewDueCount != 7 {
		t.Fatalf("expected rolled-up counts (40, 19, 7), got (%d, %d, %d)", tree[0].TotalCount, tree[0].NewCount, tree[0].ReviewDueCount)
	}

	desc := CollectDescendantIDs(decks, 1)
	if len(desc) != 3 {
		t.Fatalf("expected 3 descendants (1,2,3), got %v", desc)
	}
}

func TestBuildAIChatResponseParsesCards(t *testing.T) {
	payload := AgentSessionPayload{
		SessionID: "s-123",
		Messages: []AgentMessage{
			{Role: "system", Content: "sys"},
			{Role: "user", Content: "帮我生成单词卡"},
			{Role: "ai", Content: "```generate_cards\n{}\n```"},
			{Role: "agent", Content: "```generate_cards-result\n{\"cards\":[{\"front\":\"ephemeral\",\"back\":\"短暂的\",\"card_type\":\"vocab\"}],\"summary\":\"已生成 1 张\"}\n```"},
			{Role: "ai", Content: "已经为你生成了 1 张单词卡！"},
		},
	}

	res := buildAIChatResponse(payload)
	if len(res.GeneratedCards) != 1 {
		t.Fatalf("expected 1 generated card, got %d", len(res.GeneratedCards))
	}
	if res.GeneratedCards[0].Front != "ephemeral" {
		t.Fatalf("unexpected card front: %s", res.GeneratedCards[0].Front)
	}
	if res.AssistantReply != "已经为你生成了 1 张单词卡！" {
		t.Fatalf("unexpected assistant reply: %s", res.AssistantReply)
	}
	if len(res.Messages) != 4 {
		t.Fatalf("expected system message filtered out, got %d", len(res.Messages))
	}
}
