const diskStore = require('../storage/diskStore');

// Kept as a no-op helper for backward compatibility (diskStore seeds predefined topics on init)
const seedPredefinedTags = async () => {};

// @desc    Get all topics and custom tags
// @route   GET /api/tags
// @access  Public
const getTags = async (req, res, next) => {
  try {
    const result = await diskStore.getTags();
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new custom tag
// @route   POST /api/tags
// @access  Public
const createTag = async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Tag name is required' });
    }

    const result = await diskStore.createTag(name);
    if (result.alreadyPredefined) {
      return res.status(200).json({
        success: true,
        message: 'Tag is already part of predefined topics',
        tag: result.tag
      });
    }

    res.status(201).json({
      success: true,
      tag: result.tag
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTags,
  createTag,
  seedPredefinedTags
};
