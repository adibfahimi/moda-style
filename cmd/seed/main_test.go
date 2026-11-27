package main

import (
	"fmt"
	"testing"

	"github.com/glebarez/sqlite"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func newTestDB(t *testing.T) *gorm.DB {
	t.Helper()

	db, err := gorm.Open(sqlite.Open(fmt.Sprintf("file:seed_test_%s?mode=memory&cache=shared", t.Name())), &gorm.Config{
		Logger: logger.Discard,
	})
	if err != nil {
		t.Fatalf("opening in-memory database: %v", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		t.Fatalf("accessing database handle: %v", err)
	}
	sqlDB.SetMaxOpenConns(1)
	t.Cleanup(func() { _ = sqlDB.Close() })

	if err := db.AutoMigrate(&seedUser{}, &seedCategory{}, &seedProduct{}, &seedSize{}); err != nil {
		t.Fatalf("migrating seed schema: %v", err)
	}

	return db
}

func count[T any](t *testing.T, db *gorm.DB, model *T) int64 {
	t.Helper()

	var total int64
	if err := db.Model(model).Count(&total).Error; err != nil {
		t.Fatalf("counting rows: %v", err)
	}
	return total
}

func TestSeedCatalogueIsIdempotentAndStocked(t *testing.T) {
	db := newTestDB(t)

	for run := 1; run <= 2; run++ {
		if err := seedCatalogue(db); err != nil {
			t.Fatalf("seed run %d failed: %v", run, err)
		}

		if got := count(t, db, &seedCategory{}); got != 4 {
			t.Errorf("run %d: expected 4 categories, got %d", run, got)
		}
		if got := count(t, db, &seedProduct{}); got != 8 {
			t.Errorf("run %d: expected 8 products, got %d", run, got)
		}
		if got := count(t, db, &seedSize{}); got != 46 {
			t.Errorf("run %d: expected 46 sizes, got %d", run, got)
		}
	}

	var sizes []seedSize
	if err := db.Find(&sizes).Error; err != nil {
		t.Fatalf("loading sizes: %v", err)
	}
	for _, size := range sizes {
		if size.Stock <= 0 {
			t.Errorf("size %s/%s has non-positive stock: %d", size.Size, size.Color, size.Stock)
		}
	}
}

func TestEnsureUserCreatesHashedAccountOnce(t *testing.T) {
	db := newTestDB(t)

	created, err := ensureUser(db, "Store Admin", "admin@moda.local", "admin12345", "admin")
	if err != nil {
		t.Fatalf("seeding admin: %v", err)
	}
	if !created {
		t.Fatal("expected the first run to create the admin")
	}

	var user seedUser
	if err := db.Where("email = ?", "admin@moda.local").First(&user).Error; err != nil {
		t.Fatalf("reloading admin: %v", err)
	}
	if user.Role != "admin" {
		t.Errorf("expected admin role, got %q", user.Role)
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte("admin12345")); err != nil {
		t.Errorf("stored password does not match: %v", err)
	}

	// A second run must not create a duplicate or overwrite a changed password.
	changed, _ := bcrypt.GenerateFromPassword([]byte("changed-password"), bcrypt.DefaultCost)
	if err := db.Model(&user).Update("password", string(changed)).Error; err != nil {
		t.Fatalf("changing password: %v", err)
	}

	created, err = ensureUser(db, "Store Admin", "admin@moda.local", "admin12345", "admin")
	if err != nil {
		t.Fatalf("re-seeding admin: %v", err)
	}
	if created {
		t.Error("expected the second run not to create a duplicate")
	}
	if got := count(t, db, &seedUser{}); got != 1 {
		t.Errorf("expected exactly one user, got %d", got)
	}

	if err := db.Where("email = ?", "admin@moda.local").First(&user).Error; err != nil {
		t.Fatalf("reloading admin: %v", err)
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte("changed-password")); err != nil {
		t.Errorf("expected the changed password to survive re-seeding: %v", err)
	}
}

func TestEnsureUserPromotesAnExistingAccount(t *testing.T) {
	db := newTestDB(t)

	if _, err := ensureUser(db, "Demo", "demo@moda.local", "secret123", "user"); err != nil {
		t.Fatalf("creating customer: %v", err)
	}
	if _, err := ensureUser(db, "Demo", "demo@moda.local", "secret123", "admin"); err != nil {
		t.Fatalf("promoting customer: %v", err)
	}

	var user seedUser
	if err := db.Where("email = ?", "demo@moda.local").First(&user).Error; err != nil {
		t.Fatalf("reloading user: %v", err)
	}
	if user.Role != "admin" {
		t.Errorf("expected the role to be promoted, got %q", user.Role)
	}
}
