package main

import (
	"log"
	"memflow-backend/internal/config"
	"memflow-backend/internal/handler"
	"memflow-backend/internal/model"
	"memflow-backend/internal/repository"
	"memflow-backend/internal/router"
	"memflow-backend/internal/service"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

func connectDBWithRetry(dsn string) (*gorm.DB, error) {
	var db *gorm.DB
	var err error
	for i := 1; i <= 15; i++ {
		db, err = gorm.Open(mysql.Open(dsn), &gorm.Config{})
		if err == nil {
			sqlDB, sqlErr := db.DB()
			if sqlErr == nil && sqlDB.Ping() == nil {
				return db, nil
			}
		}
		log.Printf("waiting for MySQL (%d/15): %v", i, err)
		time.Sleep(2 * time.Second)
	}
	return nil, err
}

func main() {
	cfg := config.Load()
	gin.SetMode(cfg.Environment)

	db, err := connectDBWithRetry(cfg.DSN())
	if err != nil {
		log.Fatalf("failed to connect MySQL: %v", err)
	}

	if err := db.AutoMigrate(
		&model.User{},
		&model.Deck{},
		&model.Card{},
		&model.StudyLog{},
		&model.AISession{},
		&model.CardType{},
	); err != nil {
		log.Fatalf("failed to migrate schema: %v", err)
	}

	// Repositories
	userRepo := repository.NewUserRepository(db)
	deckRepo := repository.NewDeckRepository(db)
	cardRepo := repository.NewCardRepository(db)
	cardTypeRepo := repository.NewCardTypeRepository(db)
	studyLogRepo := repository.NewStudyLogRepository(db)
	aiSessionRepo := repository.NewAISessionRepository(db)

	// Services
	authService := service.NewAuthService(userRepo, cfg.JWTSecret)
	deckService := service.NewDeckService(deckRepo, cardRepo, studyLogRepo, userRepo)
	cardService := service.NewCardService(cardRepo, deckRepo, studyLogRepo, deckService)
	cardTypeService := service.NewCardTypeService(cardTypeRepo)
	statsService := service.NewStatsService(deckRepo, cardRepo, studyLogRepo)
	aiService := service.NewAIService(cfg.AgentURL, aiSessionRepo)

	// Handlers
	r := router.Setup(cfg.JWTSecret, router.Handlers{
		Health:   handler.NewHealthHandler(db, aiService),
		Auth:     handler.NewAuthHandler(authService),
		Deck:     handler.NewDeckHandler(deckService, statsService),
		Card:     handler.NewCardHandler(cardService),
		CardType: handler.NewCardTypeHandler(cardTypeService),
		AI:       handler.NewAIHandler(aiService),
	})

	log.Printf("MemFlow Backend listening on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("server exited: %v", err)
	}
}
