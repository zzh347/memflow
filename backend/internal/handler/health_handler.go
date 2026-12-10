package handler

import (
	"memflow-backend/internal/service"
	"memflow-backend/pkg/response"
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type HealthHandler struct {
	db        *gorm.DB
	aiService *service.AIService
}

func NewHealthHandler(db *gorm.DB, aiService *service.AIService) *HealthHandler {
	return &HealthHandler{db: db, aiService: aiService}
}

func (h *HealthHandler) Check(c *gin.Context) {
	sqlDB, err := h.db.DB()
	dbStatus := "ok"
	if err != nil || sqlDB.Ping() != nil {
		dbStatus = "down"
	}

	agentStatus := "ok"
	if !h.aiService.CheckHealth() {
		agentStatus = "unreachable"
	}

	status := http.StatusOK
	if dbStatus != "ok" {
		status = http.StatusServiceUnavailable
	}

	c.JSON(status, response.Body{
		Code:    0,
		Message: "ok",
		Data: gin.H{
			"service": "memflow-backend",
			"mysql":   dbStatus,
			"agent":   agentStatus,
		},
	})
}
