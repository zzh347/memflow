package handler

import (
	"memflow-backend/internal/middleware"
	"memflow-backend/internal/service"
	"memflow-backend/pkg/response"
	"net/http"

	"github.com/gin-gonic/gin"
)

type AIHandler struct {
	aiService *service.AIService
}

func NewAIHandler(aiService *service.AIService) *AIHandler {
	return &AIHandler{aiService: aiService}
}

func (h *AIHandler) CreateSession(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		Title string `json:"title"`
	}
	_ = c.ShouldBindJSON(&req)

	session, err := h.aiService.CreateSession(userID, req.Title)
	if err != nil {
		response.Fail(c, http.StatusBadGateway, err.Error())
		return
	}
	response.Created(c, session)
}

func (h *AIHandler) ListSessions(c *gin.Context) {
	userID := middleware.GetUserID(c)
	sessions, err := h.aiService.ListSessions(userID)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, err.Error())
		return
	}
	response.OK(c, sessions)
}

func (h *AIHandler) GetSession(c *gin.Context) {
	userID := middleware.GetUserID(c)
	sessionID := c.Param("session_id")
	res, err := h.aiService.GetSession(userID, sessionID)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, res)
}

func (h *AIHandler) Chat(c *gin.Context) {
	userID := middleware.GetUserID(c)
	sessionID := c.Param("session_id")
	var req struct {
		Message string `json:"message" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请输入对话内容")
		return
	}
	res, err := h.aiService.Chat(userID, sessionID, req.Message)
	if err != nil {
		response.Fail(c, http.StatusBadGateway, err.Error())
		return
	}
	response.OK(c, res)
}

func (h *AIHandler) Retry(c *gin.Context) {
	userID := middleware.GetUserID(c)
	sessionID := c.Param("session_id")
	res, err := h.aiService.Retry(userID, sessionID)
	if err != nil {
		response.Fail(c, http.StatusBadGateway, err.Error())
		return
	}
	response.OK(c, res)
}
