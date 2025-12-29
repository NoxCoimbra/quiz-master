// Category Selection Mixin - Shared logic for rounds that use category selection
const gameState = require('../gameState');

/**
 * Mixin for category selection functionality
 * Used by CategoryRound and RedButtonRound
 */
class CategorySelectionMixin {
  // Get 4 random categories for last place team to choose from
  getCategoryChoices() {
    const allTeams = gameState.getActiveTeams();
    
    if (allTeams.length === 0) {
      return null;
    }
    
    const lastPlaceTeam = gameState.getLastPlaceTeam();
    
    if (!lastPlaceTeam) {
      return null;
    }

    // Shuffle and pick 4 random categories
    const shuffled = [...this.availableCategories].sort(() => Math.random() - 0.5);
    const choices = shuffled.slice(0, Math.min(4, shuffled.length));

    return {
      choosingTeam: lastPlaceTeam,
      categories: choices,
      message: `${lastPlaceTeam.name} - Choose a category!`
    };
  }

  // Last place team selects a category
  selectCategory(teamId, categoryName) {
    const lastPlaceTeam = gameState.getLastPlaceTeam();
    
    if (!lastPlaceTeam || lastPlaceTeam.id !== teamId) {
      return { success: false, reason: 'Not your turn to choose' };
    }

    if (!this.availableCategories.includes(categoryName)) {
      return { success: false, reason: 'Category not available' };
    }

    this.currentCategory = categoryName;
    this.currentQuestionIndex = -1;
    
    // Remove category from available list
    this.availableCategories = this.availableCategories.filter(c => c !== categoryName);

    return {
      success: true,
      category: categoryName,
      choosingTeam: lastPlaceTeam
    };
  }
}

module.exports = CategorySelectionMixin;

