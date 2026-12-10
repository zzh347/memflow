package config

import (
	"fmt"
	"os"
)

// Config holds all runtime configuration loaded from environment variables.
type Config struct {
	Port        string
	DBHost      string
	DBPort      string
	DBUser      string
	DBPassword  string
	DBName      string
	JWTSecret   string
	AgentURL    string
	Environment string
}

// Load reads configuration from environment variables with sensible local defaults.
func Load() *Config {
	return &Config{
		Port:        getEnv("PORT", "8080"),
		DBHost:      getEnv("DB_HOST", "localhost"),
		DBPort:      getEnv("DB_PORT", "3306"),
		DBUser:      getEnv("DB_USER", "memflow"),
		DBPassword:  getEnv("DB_PASSWORD", "memflow123"),
		DBName:      getEnv("DB_NAME", "memflow"),
		JWTSecret:   getEnv("JWT_SECRET", "memflow-dev-secret-key-change-in-prod"),
		AgentURL:    getEnv("AGENT_URL", "http://localhost:5000"),
		Environment: getEnv("GIN_MODE", "debug"),
	}
}

// DSN returns the MySQL Data Source Name for GORM.
func (c *Config) DSN() string {
	return fmt.Sprintf(
		"%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		c.DBUser, c.DBPassword, c.DBHost, c.DBPort, c.DBName,
	)
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
