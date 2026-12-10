package handler

import (
	"memflow-backend/internal/middleware"
	"memflow-backend/internal/service"
	"memflow-backend/pkg/response"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type DeckHandler struct {
	deckService  *service.DeckService
	statsService *service.StatsService
}

func NewDeckHandler(deckService *service.DeckService, statsService *service.StatsService) *DeckHandler {
	return &DeckHandler{deckService: deckService, statsService: statsService}
}

func (h *DeckHandler) Tree(c *gin.Context) {
	userID := middleware.GetUserID(c)
	tree, err := h.deckService.GetTree(userID)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, err.Error())
		return
	}
	response.OK(c, tree)
}

func (h *DeckHandler) Create(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req service.DeckInput
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请求参数格式错误")
		return
	}
	deck, err := h.deckService.Create(userID, req)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.Created(c, deck)
}

func (h *DeckHandler) Update(c *gin.Context) {
	userID := middleware.GetUserID(c)
	deckID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡组 ID")
		return
	}
	var req service.DeckInput
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请求参数格式错误")
		return
	}
	deck, err := h.deckService.Update(userID, uint(deckID), req)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, deck)
}

func (h *DeckHandler) Delete(c *gin.Context) {
	userID := middleware.GetUserID(c)
	deckID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡组 ID")
		return
	}
	if err := h.deckService.Delete(userID, uint(deckID)); err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, gin.H{"deleted": deckID})
}

func (h *DeckHandler) StatsOverview(c *gin.Context) {
	userID := middleware.GetUserID(c)
	stats, err := h.statsService.GetOverview(userID)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, err.Error())
		return
	}
	response.OK(c, stats)
}

func (h *DeckHandler) GetDefaults(c *gin.Context) {
	userID := middleware.GetUserID(c)
	cfg, err := h.deckService.GetDefaultSettings(userID)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, err.Error())
		return
	}
	response.OK(c, cfg)
}
