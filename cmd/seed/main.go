// Command seed populates a Moda Style database with a demo admin account, a
// demo customer and a small clothing catalogue.
//
// It is intentionally idempotent: accounts are matched by email, categories by
// slug, products by name/category and sizes by product/size/colour, so running
// it twice does not duplicate rows or reset passwords that were changed later.
//
// The models below are deliberately local copies of the service models. The
// seeder only inserts rows into tables the services migrate; importing service
// modules here would couple the tool to every service's dependencies.
package main

import (
	"errors"
	"fmt"
	"log"
	"os"
	"strconv"
	"time"

	"github.com/adibfahimi/moda-style/common"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// seedUser mirrors the users table owned by auth-service.
type seedUser struct {
	ID        uint   `gorm:"primaryKey"`
	Name      string `gorm:"size:100"`
	Email     string `gorm:"size:255;uniqueIndex"`
	Password  string `gorm:"size:255"`
	Role      string `gorm:"size:20"`
	Banned    bool
	CreatedAt time.Time
	UpdatedAt time.Time
	DeletedAt gorm.DeletedAt `gorm:"index"`
}

func (seedUser) TableName() string { return "users" }

// seedCategory mirrors the categories table owned by product-service.
type seedCategory struct {
	ID        uint   `gorm:"primaryKey"`
	Name      string `gorm:"size:100"`
	Slug      string `gorm:"size:100"`
	ParentID  *uint
	CreatedAt time.Time
	UpdatedAt time.Time
	DeletedAt gorm.DeletedAt `gorm:"index"`
}

func (seedCategory) TableName() string { return "categories" }

// seedProduct mirrors the products table owned by product-service.
type seedProduct struct {
	ID          uint `gorm:"primaryKey"`
	Name        string
	Description string
	Price       float64
	CategoryID  uint
	ImageURL    string
	CreatedAt   time.Time
	UpdatedAt   time.Time
	DeletedAt   gorm.DeletedAt `gorm:"index"`
}

func (seedProduct) TableName() string { return "products" }

// seedSize mirrors the sizes table owned by product-service.
type seedSize struct {
	Size      string `gorm:"size:10"`
	Color     string `gorm:"size:50"`
	Stock     int
	ID        uint `gorm:"primaryKey"`
	ProductID uint
	CreatedAt time.Time
	UpdatedAt time.Time
	DeletedAt gorm.DeletedAt `gorm:"index"`
}

func (seedSize) TableName() string { return "sizes" }

func main() {
	if os.Getenv("APP_ENV") == "production" && os.Getenv("SEED_CONFIRM") != "yes" {
		log.Fatal("refusing to seed demo data with APP_ENV=production (set SEED_CONFIRM=yes to override)")
	}

	db := common.MustConnectDatabase(common.GetDatabaseConfig()).
		Session(&gorm.Session{Logger: logger.Discard})

	adminEmail := envOrDefault("SEED_ADMIN_EMAIL", "admin@moda.local")
	adminPassword := envOrDefault("SEED_ADMIN_PASSWORD", "admin12345")
	customerEmail := envOrDefault("SEED_CUSTOMER_EMAIL", "customer@moda.local")
	customerPassword := envOrDefault("SEED_CUSTOMER_PASSWORD", "customer12345")

	if len(adminPassword) < 6 || len(customerPassword) < 6 {
		log.Fatal("seed passwords must be at least 6 characters")
	}

	adminCreated, err := ensureUser(db, "Store Admin", adminEmail, adminPassword, "admin")
	if err != nil {
		log.Fatalf("seeding admin user: %v", err)
	}
	customerCreated, err := ensureUser(db, "Demo Customer", customerEmail, customerPassword, "user")
	if err != nil {
		log.Fatalf("seeding customer user: %v", err)
	}

	if !envBool("SEED_SKIP_CATALOGUE") {
		if err := seedCatalogue(db); err != nil {
			log.Fatalf("seeding catalogue: %v", err)
		}
	}

	var categories, products, sizes int64
	db.Model(&seedCategory{}).Count(&categories)
	db.Model(&seedProduct{}).Count(&products)
	db.Model(&seedSize{}).Count(&sizes)

	fmt.Println("Seed complete.")
	if adminCreated {
		fmt.Printf("  admin:    %s / %s\n", adminEmail, adminPassword)
	} else {
		fmt.Printf("  admin:    %s (already existed, password unchanged)\n", adminEmail)
	}
	if customerCreated {
		fmt.Printf("  customer: %s / %s\n", customerEmail, customerPassword)
	} else {
		fmt.Printf("  customer: %s (already existed, password unchanged)\n", customerEmail)
	}
	fmt.Printf("  catalogue: %d categories, %d products, %d sizes\n", categories, products, sizes)
	fmt.Println("These are demo credentials; do not reuse them in production.")
}

// ensureUser creates the account when absent and makes sure an existing account
// has the requested role. Passwords of existing accounts are never overwritten.
func ensureUser(db *gorm.DB, name, email, password, role string) (created bool, err error) {
	var user seedUser
	err = db.Where("email = ?", email).First(&user).Error

	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		hash, hashErr := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
		if hashErr != nil {
			return false, fmt.Errorf("hashing password: %w", hashErr)
		}

		user = seedUser{
			Name:     name,
			Email:    email,
			Password: string(hash),
			Role:     role,
		}
		if err := db.Create(&user).Error; err != nil {
			return false, err
		}
		return true, nil

	case err != nil:
		return false, err

	case user.Role != role:
		if err := db.Model(&user).Update("role", role).Error; err != nil {
			return false, err
		}
		return false, nil

	default:
		return false, nil
	}
}

type catalogueEntry struct {
	Name        string
	Description string
	Category    string // category slug
	ImageURL    string
	Price       float64
	Sizes       []seedSize
}

func seedCatalogue(db *gorm.DB) error {
	categories := []struct {
		Name string
		Slug string
	}{
		{"Women", "women"},
		{"Men", "men"},
		{"Accessories", "accessories"},
		{"Footwear", "footwear"},
	}

	ids := make(map[string]uint, len(categories))
	for _, category := range categories {
		id, err := ensureCategory(db, category.Name, category.Slug)
		if err != nil {
			return fmt.Errorf("category %q: %w", category.Name, err)
		}
		ids[category.Slug] = id
	}

	entries := []catalogueEntry{
		{
			Name:        "Linen Oversized Shirt",
			Description: "Airy European linen with a relaxed drop shoulder and a soft, lived-in finish.",
			Category:    "women",
			ImageURL:    unsplash("1521572163474-6864f9cf17ab"),
			Price:       68,
			Sizes:       variants([]string{"XS", "S", "M", "L"}, []string{"Sand", "White"}, 14),
		},
		{
			Name:        "Wide-Leg Denim",
			Description: "High-rise rigid denim cut with a long, sweeping leg and a clean five-pocket finish.",
			Category:    "women",
			ImageURL:    unsplash("1542272604-787c3835535d"),
			Price:       92,
			Sizes:       variants([]string{"26", "28", "30", "32"}, []string{"Indigo", "Ecru"}, 12),
		},
		{
			Name:        "Merino Crew Sweater",
			Description: "Fine-gauge extra-fine merino with a classic crew neck that layers without bulk.",
			Category:    "men",
			ImageURL:    unsplash("1551028719-00167b16eac5"),
			Price:       120,
			Sizes:       variants([]string{"S", "M", "L", "XL"}, []string{"Charcoal", "Navy"}, 16),
		},
		{
			Name:        "Tailored Wool Trousers",
			Description: "A sharp straight-leg cut in stretch wool, finished with a hidden hook closure.",
			Category:    "men",
			ImageURL:    unsplash("1594938298603-c8148c4dae35"),
			Price:       128,
			Sizes:       variants([]string{"30", "32", "34", "36"}, []string{"Black", "Stone"}, 10),
		},
		{
			Name:        "Leather Weekender Bag",
			Description: "Full-grain leather holdall with a cotton-lined interior and detachable shoulder strap.",
			Category:    "accessories",
			ImageURL:    unsplash("1553062407-98eeb64c6a62"),
			Price:       185,
			Sizes:       variants([]string{"One Size"}, []string{"Tan", "Black"}, 8),
		},
		{
			Name:        "Silk Twill Scarf",
			Description: "Hand-finished silk twill with a painterly print and rolled edges.",
			Category:    "accessories",
			ImageURL:    unsplash("1601924994987-69e26d50dc26"),
			Price:       54,
			Sizes:       variants([]string{"One Size"}, []string{"Terracotta", "Ivory"}, 20),
		},
		{
			Name:        "Minimal Leather Sneakers",
			Description: "Low-profile sneakers in smooth calf leather with a cushioned rubber sole.",
			Category:    "footwear",
			ImageURL:    unsplash("1549298916-b41d501d3772"),
			Price:       110,
			Sizes:       variants([]string{"40", "41", "42", "43", "44"}, []string{"White"}, 9),
		},
		{
			Name:        "Chelsea Boots",
			Description: "Suede Chelsea boots with elastic side panels and a stacked leather heel.",
			Category:    "footwear",
			ImageURL:    unsplash("1608256246200-53e635b5b65f"),
			Price:       165,
			Sizes:       variants([]string{"40", "41", "42", "43", "44"}, []string{"Brown"}, 7),
		},
	}

	for _, entry := range entries {
		categoryID, ok := ids[entry.Category]
		if !ok {
			return fmt.Errorf("unknown category slug %q", entry.Category)
		}

		productID, err := ensureProduct(db, entry, categoryID)
		if err != nil {
			return fmt.Errorf("product %q: %w", entry.Name, err)
		}

		for _, size := range entry.Sizes {
			if err := ensureSize(db, productID, size); err != nil {
				return fmt.Errorf("size %s/%s of %q: %w", size.Size, size.Color, entry.Name, err)
			}
		}
	}

	return nil
}

func ensureCategory(db *gorm.DB, name, slug string) (uint, error) {
	var category seedCategory
	err := db.Where("slug = ?", slug).First(&category).Error

	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		category = seedCategory{Name: name, Slug: slug}
		if err := db.Create(&category).Error; err != nil {
			return 0, err
		}
	case err != nil:
		return 0, err
	}

	return category.ID, nil
}

func ensureProduct(db *gorm.DB, entry catalogueEntry, categoryID uint) (uint, error) {
	var product seedProduct
	err := db.Where("name = ? AND category_id = ?", entry.Name, categoryID).First(&product).Error

	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		product = seedProduct{
			Name:        entry.Name,
			Description: entry.Description,
			Price:       entry.Price,
			CategoryID:  categoryID,
			ImageURL:    entry.ImageURL,
		}
		if err := db.Create(&product).Error; err != nil {
			return 0, err
		}
	case err != nil:
		return 0, err
	}

	return product.ID, nil
}

func ensureSize(db *gorm.DB, productID uint, size seedSize) error {
	var existing seedSize
	err := db.Where("product_id = ? AND size = ? AND color = ?", productID, size.Size, size.Color).
		First(&existing).Error

	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		existing = seedSize{
			ProductID: productID,
			Size:      size.Size,
			Color:     size.Color,
			Stock:     size.Stock,
		}
		return db.Create(&existing).Error
	case err != nil:
		return err
	default:
		return nil
	}
}

// variants expands a list of sizes and colours into stock rows. Stock rises
// slightly per size/colour so the demo has low-stock badges as well.
func variants(sizes, colors []string, baseStock int) []seedSize {
	rows := make([]seedSize, 0, len(sizes)*len(colors))
	for sizeIndex, size := range sizes {
		for colorIndex, color := range colors {
			rows = append(rows, seedSize{
				Size:  size,
				Color: color,
				Stock: baseStock + sizeIndex*2 - colorIndex*3,
			})
		}
	}
	return rows
}

func unsplash(id string) string {
	return "https://images.unsplash.com/photo-" + id + "?auto=format&fit=crop&w=800&q=80"
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func envBool(key string) bool {
	value, _ := strconv.ParseBool(os.Getenv(key))
	return value
}
