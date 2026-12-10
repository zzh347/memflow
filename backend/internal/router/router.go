package router

import (
	"memflow-backend/internal/handler"
	"memflow-backend/internal/middleware"

	"github.com/gin-gonic/gin"
)

type Handlers struct {
	Health   *handler.HealthHandler
	Auth     *handler.AuthHandler
	Deck     *handler.DeckHandler
	Card     *handler.CardHandler
	CardType *handler.CardTypeHandler
	AI       *handler.AIHandler
}

func Setup(jwtSecret string, h Handlers) *gin.Engine {
	r := gin.Default()
	r.Use(middleware.CORS())

	api := r.Group("/api")
	{
		api.GET("/health", h.Health.Check)

		auth := api.Group("/auth")
		{
			auth.POST("/register", h.Auth.Register)
			auth.POST("/login", h.Auth.Login)
		}

		protected := api.Group("")
		protected.Use(middleware.JWTAuth(jwtSecret))
		{
			protected.GET("/auth/me", h.Auth.Me)

			protected.GET("/stats/overview", h.Deck.StatsOverview)

			protected.GET("/decks", h.Deck.Tree)
			protected.GET("/decks/defaults", h.Deck.GetDefaults)
			protected.POST("/decks", h.Deck.Create)
			protected.PUT("/decks/:id", h.Deck.Update)
			protected.DELETE("/decks/:id", h.Deck.Delete)

			protected.GET("/decks/:id/cards", h.Card.ListByDeck)
			protected.GET("/decks/:id/study", h.Card.StudyQueue)
			protected.GET("/decks/:id/review", h.Card.ReviewQueue)

			protected.POST("/cards", h.Card.Create)
			protected.POST("/cards/batch", h.Card.CreateBatch)
			protected.PUT("/cards/:id", h.Card.Update)
			protected.DELETE("/cards/:id", h.Card.Delete)
			protected.POST("/cards/:id/rate", h.Card.Rate)

			protected.GET("/card-types", h.CardType.List)
			protected.POST("/card-types", h.CardType.Create)
			protected.PUT("/card-types/:id", h.CardType.Update)
			protected.DELETE("/card-types/:id", h.CardType.Delete)
			protected.POST("/card-types/reset", h.CardType.Reset)

			protected.POST("/ai/sessions", h.AI.CreateSession)
			protected.GET("/ai/sessions", h.AI.ListSessions)
			protected.GET("/ai/sessions/:session_id", h.AI.GetSession)
			protected.POST("/ai/sessions/:session_id/chat", h.AI.Chat)
			protected.POST("/ai/sessions/:session_id/retry", h.AI.Retry)
		}
	}

	return r
}
