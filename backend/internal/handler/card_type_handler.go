package handler

import (
	"memflow-backend/internal/middleware"
	"memflow-backend/internal/service"
	"memflow-backend/pkg/response"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

type CardTypeHandler struct {
	service *service.CardTypeService
}

func NewCardTypeHandler(service *service.CardTypeService) *CardTypeHandler {
	return &CardTypeHandler{service: service}
}

func (h *CardTypeHandler) List(c *gin.Context) {
	userID := middleware.GetUserID(c)
	items, err := h.service.List(userID)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, err.Error())
		return
	}
	response.OK(c, items)
}

func (h *CardTypeHandler) Create(c *gin.Context) {
	userID := middleware.GetUserID(c)
	var req struct {
		Name   string `json:"name" binding:"required"`
		Prompt string `json:"prompt"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请填写卡片类型名称")
		return
	}
	ct, err := h.service.Create(userID, req.Name, req.Prompt)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.Created(c, ct)
}

func (h *CardTypeHandler) Update(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡片类型 ID")
		return
	}
	var req struct {
		Name   string `json:"name" binding:"required"`
		Prompt string `json:"prompt"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Fail(c, http.StatusBadRequest, "请填写卡片类型名称")
		return
	}
	ct, err := h.service.Update(userID, uint(id), req.Name, req.Prompt)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, ct)
}

func (h *CardTypeHandler) Delete(c *gin.Context) {
	userID := middleware.GetUserID(c)
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		response.Fail(c, http.StatusBadRequest, "无效的卡片类型 ID")
		return
	}
	if err := h.service.Delete(userID, uint(id)); err != nil {
		response.Fail(c, http.StatusBadRequest, err.Error())
		return
	}
	response.OK(c, gin.H{"deleted": id})
}

func (h *CardTypeHandler) Reset(c *gin.Context) {
	userID := middleware.GetUserID(c)
	items, err := h.service.ResetDefaults(userID)
	if err != nil {
		response.Fail(c, http.StatusInternalServerError, err.Error())
		return
	}
	response.OK(c, items)
}
