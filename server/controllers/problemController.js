const crypto = require('crypto');
const diskStore = require('../storage/diskStore');
const { VALID_PLATFORMS, VALID_DIFFICULTIES } = require('../config/constants');

// Helper to check if something is typed for an approach variant
const isApproachFilled = (app) =>
  Boolean(
    (app && app.code && app.code.trim().length > 0) ||
      (app && app.explanation && app.explanation.trim().length > 0) ||
      (app && app.timeComplexity && app.timeComplexity.trim().length > 0) ||
      (app && app.spaceComplexity && app.spaceComplexity.trim().length > 0) ||
      (app && app.notes && app.notes.trim().length > 0)
  );

// @desc    Get all problems with search, filtering, sorting, pagination
// @route   GET /api/problems
// @access  Public
const getProblems = async (req, res, next) => {
  try {
    const result = diskStore.getProblems(req.query);
    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single problem by ID
// @route   GET /api/problems/:id
// @access  Public
const getProblemById = async (req, res, next) => {
  try {
    const problem = diskStore.getProblemById(req.params.id);
    if (!problem) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }
    res.json({ success: true, problem });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new problem
// @route   POST /api/problems
// @access  Public
const createProblem = async (req, res, next) => {
  try {
    const {
      title,
      problemNumber,
      platform,
      customPlatformName,
      problemUrl,
      difficulty,
      topics,
      customTags,
      language,
      firstSolveStatus,
      confusionNotes,
      firstSolvedAt,
      approaches
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Problem title is required' });
    }
    if (!problemNumber || !problemNumber.toString().trim()) {
      return res.status(400).json({ success: false, message: 'Problem identifier / number is required' });
    }
    if (!platform || !VALID_PLATFORMS.includes(platform)) {
      return res.status(400).json({ success: false, message: 'Valid platform is required' });
    }
    if (platform === 'Other' && (!customPlatformName || !customPlatformName.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Custom platform name is required when platform is Other'
      });
    }
    if (difficulty && !VALID_DIFFICULTIES.includes(difficulty)) {
      return res.status(400).json({ success: false, message: 'Invalid difficulty value' });
    }

    const existing = diskStore.findDuplicateProblem(
      platform,
      customPlatformName,
      problemNumber.toString().trim()
    );

    if (existing) {
      const platformLabel = platform === 'Other' ? customPlatformName : platform;
      return res.status(409).json({
        success: false,
        message: `A problem with identifier "${problemNumber}" already exists on ${platformLabel} ("${existing.title}").`,
        existingId: existing._id
      });
    }

    let processedApproaches = [];
    if (Array.isArray(approaches) && approaches.length > 0) {
      const filled = approaches.filter(isApproachFilled);
      const toKeep = filled.length > 0 ? filled : [approaches[0]];
      processedApproaches = toKeep.map((app) => ({
        ...app,
        id: app.id || crypto.randomUUID(),
        name: app.name ? app.name.trim() : 'Approach'
      }));
    } else {
      processedApproaches = [
        {
          id: crypto.randomUUID(),
          name: 'Optimal',
          explanation: '',
          code: '',
          language: language || 'C++',
          timeComplexity: '',
          spaceComplexity: '',
          notes: ''
        }
      ];
    }

    const problemData = {
      title: title.trim(),
      problemNumber: problemNumber.toString().trim(),
      platform,
      customPlatformName: platform === 'Other' ? (customPlatformName || '').trim() : '',
      problemUrl: (problemUrl || '').trim(),
      difficulty: difficulty || 'Medium',
      topics: Array.isArray(topics) ? Array.from(new Set(topics.filter(Boolean))) : [],
      customTags: Array.isArray(customTags)
        ? Array.from(new Set(customTags.filter(Boolean).map((t) => t.trim())))
        : [],
      language: language || 'C++',
      firstSolveStatus: (firstSolveStatus || '').trim(),
      confusionNotes: confusionNotes || '',
      firstSolvedAt: firstSolvedAt ? new Date(firstSolvedAt).toISOString() : new Date().toISOString(),
      approaches: processedApproaches
    };

    const newProblem = await diskStore.createProblem(problemData);

    res.status(201).json({
      success: true,
      message: 'Problem created successfully',
      problem: newProblem
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update problem details
// @route   PUT /api/problems/:id
// @access  Public
const updateProblem = async (req, res, next) => {
  try {
    const existingProblem = diskStore.getProblemById(req.params.id);
    if (!existingProblem) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }

    const {
      title,
      problemNumber,
      platform,
      customPlatformName,
      problemUrl,
      difficulty,
      topics,
      customTags,
      language,
      firstSolveStatus,
      confusionNotes,
      firstSolvedAt,
      approaches
    } = req.body;

    if (platform !== undefined && !VALID_PLATFORMS.includes(platform)) {
      return res.status(400).json({ success: false, message: 'Invalid platform value' });
    }
    if (difficulty !== undefined && !VALID_DIFFICULTIES.includes(difficulty)) {
      return res.status(400).json({ success: false, message: 'Invalid difficulty value' });
    }

    if (problemNumber || platform) {
      const checkPlat = platform || existingProblem.platform;
      const checkCustom =
        checkPlat === 'Other'
          ? customPlatformName !== undefined
            ? customPlatformName
            : existingProblem.customPlatformName
          : '';
      const checkNum = (problemNumber || existingProblem.problemNumber).toString().trim();

      const dup = diskStore.findDuplicateProblem(checkPlat, checkCustom, checkNum, existingProblem._id);
      if (dup) {
        const platformLabel = checkPlat === 'Other' ? checkCustom : checkPlat;
        return res.status(409).json({
          success: false,
          message: `A problem with identifier "${checkNum}" already exists on ${platformLabel} ("${dup.title}").`,
          existingId: dup._id
        });
      }
    }

    const updates = {};
    if (title !== undefined) updates.title = title.trim();
    if (problemNumber !== undefined) updates.problemNumber = problemNumber.toString().trim();
    if (platform !== undefined) updates.platform = platform;
    if (customPlatformName !== undefined) {
      const effectivePlat = platform || existingProblem.platform;
      updates.customPlatformName =
        effectivePlat === 'Other' ? (customPlatformName || '').trim() : '';
    }
    if (problemUrl !== undefined) updates.problemUrl = (problemUrl || '').trim();
    if (difficulty !== undefined) updates.difficulty = difficulty;
    if (topics !== undefined) {
      updates.topics = Array.isArray(topics) ? Array.from(new Set(topics.filter(Boolean))) : [];
    }
    if (customTags !== undefined) {
      updates.customTags = Array.isArray(customTags)
        ? Array.from(new Set(customTags.filter(Boolean).map((t) => t.trim())))
        : [];
    }
    if (language !== undefined) updates.language = language;
    if (firstSolveStatus !== undefined) updates.firstSolveStatus = firstSolveStatus.trim();
    if (confusionNotes !== undefined) updates.confusionNotes = confusionNotes;
    if (firstSolvedAt) updates.firstSolvedAt = new Date(firstSolvedAt).toISOString();

    if (Array.isArray(approaches) && approaches.length > 0) {
      const filled = approaches.filter(isApproachFilled);
      const toKeep = filled.length > 0 ? filled : [approaches[0]];
      updates.approaches = toKeep.map((app) => ({
        ...app,
        id: app.id || crypto.randomUUID(),
        name: app.name ? app.name.trim() : 'Approach'
      }));
    }

    const updated = await diskStore.updateProblem(req.params.id, updates);

    res.json({
      success: true,
      message: 'Problem updated successfully',
      problem: updated
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a problem
// @route   DELETE /api/problems/:id
// @access  Public
const deleteProblem = async (req, res, next) => {
  try {
    const deleted = await diskStore.deleteProblem(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }

    res.json({
      success: true,
      message: 'Problem deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark problem as revisited
// @route   POST /api/problems/:id/revisit
// @access  Public
const markAsRevisited = async (req, res, next) => {
  try {
    const { notes = '', variantReviewed = '', solveStatus = '' } = req.body;
    const nowIso = new Date().toISOString();
    const revisionEvent = {
      id: crypto.randomUUID(),
      timestamp: nowIso,
      solveStatus: (solveStatus || '').trim(),
      notes: notes.trim(),
      variantReviewed: variantReviewed.trim()
    };

    const result = await diskStore.saveProblemMutation(req.params.id, (problem) => {
      problem.lastRevisitedAt = nowIso;
      problem.revisitCount = (problem.revisitCount || 0) + 1;
      problem.revisionHistory.push(revisionEvent);
    });

    if (!result) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }

    res.json({
      success: true,
      message: 'Revision recorded successfully',
      problem: result.problem,
      revisionEvent
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get revision history for a problem
// @route   GET /api/problems/:id/revision-history
// @access  Public
const getRevisionHistory = async (req, res, next) => {
  try {
    const problem = diskStore.getProblemById(req.params.id);
    if (!problem) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }

    res.json({
      success: true,
      revisionHistory: problem.revisionHistory,
      revisitCount: problem.revisitCount,
      lastRevisitedAt: problem.lastRevisitedAt,
      firstSolvedAt: problem.firstSolvedAt
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a new solution variant
// @route   POST /api/problems/:id/approaches
// @access  Public
const addApproachVariant = async (req, res, next) => {
  try {
    const { name, explanation, code, language, timeComplexity, spaceComplexity, notes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Approach name is required' });
    }

    const trimmedName = name.trim();
    let newApproach = null;

    const result = await diskStore.saveProblemMutation(req.params.id, (problem) => {
      const nameExists = problem.approaches.some(
        (app) => app.name.toLowerCase() === trimmedName.toLowerCase()
      );
      if (nameExists) {
        return {
          abort: true,
          status: 400,
          message: `An approach named "${trimmedName}" already exists for this problem.`
        };
      }

      newApproach = {
        id: crypto.randomUUID(),
        name: trimmedName,
        explanation: explanation || '',
        code: code || '',
        language: language || problem.language || 'C++',
        timeComplexity: timeComplexity || '',
        spaceComplexity: spaceComplexity || '',
        notes: notes || ''
      };

      problem.approaches.push(newApproach);
    });

    if (!result) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }
    if (result.abort) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    res.status(201).json({
      success: true,
      message: 'Approach added successfully',
      approach: newApproach,
      approaches: result.problem.approaches
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a specific solution variant
// @route   PUT /api/problems/:id/approaches/:approachId
// @access  Public
const updateApproachVariant = async (req, res, next) => {
  try {
    const { id, approachId } = req.params;
    const { name, explanation, code, language, timeComplexity, spaceComplexity, notes } = req.body;
    let updatedIndex = -1;

    const result = await diskStore.saveProblemMutation(id, (problem) => {
      const approachIndex = problem.approaches.findIndex((app) => app.id === approachId);
      if (approachIndex === -1) {
        return { abort: true, status: 404, message: 'Approach variant not found' };
      }

      if (
        name &&
        name.trim() &&
        name.trim().toLowerCase() !== problem.approaches[approachIndex].name.toLowerCase()
      ) {
        const nameExists = problem.approaches.some(
          (app, idx) => idx !== approachIndex && app.name.toLowerCase() === name.trim().toLowerCase()
        );
        if (nameExists) {
          return {
            abort: true,
            status: 400,
            message: `An approach named "${name.trim()}" already exists for this problem.`
          };
        }
        problem.approaches[approachIndex].name = name.trim();
      }

      if (explanation !== undefined) problem.approaches[approachIndex].explanation = explanation;
      if (code !== undefined) problem.approaches[approachIndex].code = code;
      if (language !== undefined) problem.approaches[approachIndex].language = language;
      if (timeComplexity !== undefined) problem.approaches[approachIndex].timeComplexity = timeComplexity;
      if (spaceComplexity !== undefined) problem.approaches[approachIndex].spaceComplexity = spaceComplexity;
      if (notes !== undefined) problem.approaches[approachIndex].notes = notes;

      updatedIndex = approachIndex;
    });

    if (!result) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }
    if (result.abort) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    res.json({
      success: true,
      message: 'Approach updated successfully',
      approach: result.problem.approaches[updatedIndex],
      approaches: result.problem.approaches
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Rename a solution variant
// @route   PATCH /api/problems/:id/approaches/:approachId/rename
// @access  Public
const renameApproachVariant = async (req, res, next) => {
  try {
    const { id, approachId } = req.params;
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'New approach name is required' });
    }

    const trimmed = name.trim();
    let updatedIndex = -1;

    const result = await diskStore.saveProblemMutation(id, (problem) => {
      const approachIndex = problem.approaches.findIndex((app) => app.id === approachId);
      if (approachIndex === -1) {
        return { abort: true, status: 404, message: 'Approach variant not found' };
      }

      const nameExists = problem.approaches.some(
        (app, idx) => idx !== approachIndex && app.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (nameExists) {
        return {
          abort: true,
          status: 400,
          message: `An approach named "${trimmed}" already exists.`
        };
      }

      problem.approaches[approachIndex].name = trimmed;
      updatedIndex = approachIndex;
    });

    if (!result) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }
    if (result.abort) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    res.json({
      success: true,
      message: 'Approach renamed successfully',
      approach: result.problem.approaches[updatedIndex],
      approaches: result.problem.approaches
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a solution variant
// @route   DELETE /api/problems/:id/approaches/:approachId
// @access  Public
const deleteApproachVariant = async (req, res, next) => {
  try {
    const { id, approachId } = req.params;
    let deletedName = '';

    const result = await diskStore.saveProblemMutation(id, (problem) => {
      if (problem.approaches.length <= 1) {
        return {
          abort: true,
          status: 400,
          message: 'Cannot delete the only remaining approach variant. A problem must have at least one approach.'
        };
      }

      const approachIndex = problem.approaches.findIndex((app) => app.id === approachId);
      if (approachIndex === -1) {
        return { abort: true, status: 404, message: 'Approach variant not found' };
      }

      deletedName = problem.approaches[approachIndex].name;
      problem.approaches.splice(approachIndex, 1);
    });

    if (!result) {
      return res.status(404).json({ success: false, message: 'Problem not found' });
    }
    if (result.abort) {
      return res.status(result.status).json({ success: false, message: result.message });
    }

    res.json({
      success: true,
      message: `Approach "${deletedName}" deleted successfully`,
      approaches: result.problem.approaches
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProblems,
  getProblemById,
  createProblem,
  updateProblem,
  deleteProblem,
  markAsRevisited,
  getRevisionHistory,
  addApproachVariant,
  updateApproachVariant,
  renameApproachVariant,
  deleteApproachVariant
};
