const diskStore = require('../storage/diskStore');

// @desc    Get dashboard statistics calculated from disk storage
// @route   GET /api/stats/dashboard
// @access  Public
const getDashboardStats = async (req, res, next) => {
  try {
    const stats = diskStore.getDashboardStats();
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats
};
