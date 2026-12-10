package response

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// Body is the unified API response envelope.
type Body struct {
	Code    int         `json:"code"`
	Message string      `json:"message"`
	Data    interface{} `json:"data,omitempty"`
}

// OK sends a 200 JSON response.
func OK(c *gin.Context, data interface{}) {
	c.JSON(http.StatusOK, Body{
		Code:    0,
		Message: "ok",
		Data:    data,
	})
}

// Created sends a 201 JSON response.
func Created(c *gin.Context, data interface{}) {
	c.JSON(http.StatusCreated, Body{
		Code:    0,
		Message: "created",
		Data:    data,
	})
}

// Fail sends an error JSON response with the given HTTP status code.
func Fail(c *gin.Context, status int, msg string) {
	c.JSON(status, Body{
		Code:    status,
		Message: msg,
	})
}
