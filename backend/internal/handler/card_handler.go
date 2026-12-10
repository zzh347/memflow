package handler

import (
	"memflow-backend/internal/middleware"
	"memflow-backend/internal/service"
	"memflow-backend/pkg/response"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type CardHandler struct {
	cardService *service.CardService
}

func NewCardHandler(cardService *service.CardService) *CardHandler {
	return &CardHandler{cardService: cardService}
}

func (h *CardHandler) ListByDeck(c *gin.Context) {
	userID := middleware.GetUserID(c)
	deckID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡组 ID")
		return
	}
	includeChildren := c.Query("include_children") == "true"
	search := c.Query("search")
	status := c.Query("status")

	cards, err := h.cardService.ListByDeck(userID, uint(deckID), includeChildren, search, status)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, cards)
}

func (h *CardHandler) Create(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req service.CardInput
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请求参数格式错误")
		return
	}
	card, err := h.cardService.Create(userID, req)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.Created(c, card)
}

func (h *CardHandler) CreateBatch(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		DeckID uint                    `json:"deck_id" binding:"required"`
		Cards  []service.BatchCardItem `json:"cards" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请求参数格式错误")
		return
	}
	count, err := h.cardService.CreateBatch(userID, req.DeckID, req.Cards)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.Created(c, gin.H{"imported_count": count})
}

func (h *CardHandler) Update(c *gin.Context) {
	userID := middleware.GetUserID(c)
	cardID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡片 ID")
		return
	}
	var req service.CardInput
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请求参数格式错误")
		return
	}
	card, err := h.cardService.Update(userID, uint(cardID), req)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, card)
}

func (h *CardHandler) Delete(c *gin.Context) {
	userID := middleware.GetUserID(c)
	cardID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡片 ID")
		return
	}
	if err := h.cardService.Delete(userID, uint(cardID)); err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, gin.H{"deleted": cardID})
}

func (h *CardHandler) StudyQueue(c *gin.Context) {
	h.getQueue(c, "study")
}

func (h *CardHandler) ReviewQueue(c *gin.Context) {
	h.getQueue(c, "review")
}

func (h *CardHandler) getQueue(c *gin.Context, mode string) {
	userID := middleware.GetUserID(c)
	deckID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡组 ID")
		return
	}
	includeChildren := c.Query("include_children") == "true"
	ignoreLimit := c.Query("ignore_limit") == "true"
	includeAhead := c.Query("ahead") == "true"

	q, err := h.cardService.GetQueue(userID, uint(deckID), mode, includeChildren, ignoreLimit, includeAhead)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, q)
}

func (h *CardHandler) Rate(c *gin.Context) {
	userID := middleware.GetUserID(c)
	cardID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡片 ID")
		return
	}
	var req struct {
		IntervalMinutes int `json:"interval_minutes" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请提供有效的间隔时间")
		return
	}
	card, err := h.cardService.RateCard(userID, uint(cardID), req.IntervalMinutes)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, card)
}
