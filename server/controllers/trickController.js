const diskStore = require('../storage/diskStore');

// @desc    Get all tricks with optional filtering and search
// @route   GET /api/tricks
// @access  Public
const getTricks = async (req, res, next) => {
  try {
    const tricks = diskStore.getTricks(req.query);
    res.json({
      success: true,
      count: tricks.length,
      tricks
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single trick by ID
// @route   GET /api/tricks/:id
// @access  Public
const getTrickById = async (req, res, next) => {
  try {
    const trick = diskStore.getTrickById(req.params.id);
    if (!trick) {
      return res.status(404).json({
        success: false,
        message: 'Trick not found'
      });
    }
    res.json({
      success: true,
      trick
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new trick
// @route   POST /api/tricks
// @access  Public
const createTrick = async (req, res, next) => {
  try {
    const { title, description, code, language, tags } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Trick title is required'
      });
    }

    const trick = await diskStore.createTrick({
      title,
      description,
      code,
      language,
      tags
    });

    res.status(201).json({
      success: true,
      trick
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update trick
// @route   PUT /api/tricks/:id
// @access  Public
const updateTrick = async (req, res, next) => {
  try {
    const { title, description, code, language, tags } = req.body;

    if (title !== undefined && !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Trick title cannot be empty'
      });
    }

    const updates = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (code !== undefined) updates.code = code;
    if (language !== undefined) updates.language = language;
    if (tags !== undefined) updates.tags = tags;

    const updated = await diskStore.updateTrick(req.params.id, updates);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Trick not found'
      });
    }

    res.json({
      success: true,
      trick: updated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete trick
// @route   DELETE /api/tricks/:id
// @access  Public
const deleteTrick = async (req, res, next) => {
  try {
    const deleted = await diskStore.deleteTrick(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Trick not found'
      });
    }

    res.json({
      success: true,
      message: 'Trick deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTricks,
  getTrickById,
  createTrick,
  updateTrick,
  deleteTrick
};
