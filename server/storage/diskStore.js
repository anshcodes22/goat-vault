const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const {
  PREDEFINED_TOPICS,
  VALID_PLATFORMS,
  VALID_DIFFICULTIES
} = require('../config/constants');

const generateId = () => crypto.randomBytes(12).toString('hex');

const escapeRegex = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toIsoDate = (val, fallback = null) => {
  if (!val) return fallback;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
};

const isDirWritable = (dirPath) => {
  try {
    fs.accessSync(dirPath, fs.constants.W_OK | fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
};

const pathExists = async (targetPath) => {
  try {
    await fsp.access(targetPath);
    return true;
  } catch {
    return false;
  }
};

const atomicWriteJson = async (filePath, data) => {
  const dir = path.dirname(filePath);
  await fsp.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
  await fsp.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
  await fsp.rename(tempPath, filePath);
};

const getDirStats = async (dirPath) => {
  let totalBytes = 0;
  let fileCount = 0;

  const walk = async (current) => {
    let entries = [];
    try {
      entries = await fsp.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const stat = await fsp.stat(fullPath).catch(() => null);
        if (stat) {
          totalBytes += stat.size;
          fileCount += 1;
        }
      }
    }
  };

  await walk(dirPath);
  return { totalBytes, fileCount };
};

class DiskStore {
  constructor() {
    this.vaultDir = null;
    this.isPortable = false;
    this.initialized = false;
    this.vaultMeta = null;
    this.problems = new Map();
    this.tricks = new Map();
    this.tags = new Map(); // lowerName -> { name, category, count, createdAt, updatedAt }
    this.writeQueue = Promise.resolve();
  }

  enqueue(task) {
    const run = this.writeQueue.then(task, task);
    this.writeQueue = run.catch(() => {});
    return run;
  }

  resolveDefaultVaultDir({ portableRoot, fallbackUserDataDir } = {}) {
    if (process.env.DSA_VAULT_DATA_DIR) {
      return {
        vaultDir: path.resolve(process.env.DSA_VAULT_DATA_DIR),
        isPortable: true
      };
    }

    const basePortable = portableRoot || path.resolve(__dirname, '../..');
    const portableCandidate = path.join(basePortable, 'vault-data');

    if (fs.existsSync(portableCandidate) && isDirWritable(portableCandidate)) {
      return { vaultDir: portableCandidate, isPortable: true };
    }

    if (isDirWritable(basePortable)) {
      return { vaultDir: portableCandidate, isPortable: true };
    }

    const fallbackBase = fallbackUserDataDir || basePortable;
    return {
      vaultDir: path.join(fallbackBase, 'vault-data'),
      isPortable: false
    };
  }

  async resolveVaultTargetDir(candidateDir) {
    const resolved = path.resolve(candidateDir);
    const hasDirectProblems = await pathExists(path.join(resolved, 'problems'));
    const hasDirectMeta = await pathExists(path.join(resolved, 'vault-meta.json'));
    if (hasDirectProblems || hasDirectMeta) {
      return resolved;
    }

    const nestedVault = path.join(resolved, 'vault-data');
    const hasNestedProblems = await pathExists(path.join(nestedVault, 'problems'));
    const hasNestedMeta = await pathExists(path.join(nestedVault, 'vault-meta.json'));
    if (hasNestedProblems || hasNestedMeta) {
      return nestedVault;
    }

    return resolved;
  }

  async init(targetVaultDir, { isPortable } = {}) {
    return this.enqueue(async () => {
      await this._loadFromDisk(targetVaultDir, isPortable);
    });
  }

  async _loadFromDisk(targetVaultDir, isPortable) {
    const resolvedDir = path.resolve(targetVaultDir);
    await fsp.mkdir(path.join(resolvedDir, 'problems'), { recursive: true });
    await fsp.mkdir(path.join(resolvedDir, 'tricks'), { recursive: true });

    this.vaultDir = resolvedDir;
    if (typeof isPortable === 'boolean') {
      this.isPortable = isPortable;
    }

    // Load or initialize vault-meta.json
    const metaPath = path.join(resolvedDir, 'vault-meta.json');
    const nowIso = new Date().toISOString();
    let meta = null;
    if (await pathExists(metaPath)) {
      try {
        meta = JSON.parse(await fsp.readFile(metaPath, 'utf8'));
      } catch {
        meta = null;
      }
    }
    if (!meta || !meta.vaultId) {
      meta = {
        schemaVersion: 1,
        vaultId: crypto.randomUUID(),
        appName: 'GOAT Vault',
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await atomicWriteJson(metaPath, meta);
    }
    this.vaultMeta = meta;

    // Load problems
    this.problems.clear();
    const problemsDir = path.join(resolvedDir, 'problems');
    const problemFiles = await fsp.readdir(problemsDir);
    for (const file of problemFiles) {
      if (!file.endsWith('.json') || file.startsWith('.')) continue;
      try {
        const raw = await fsp.readFile(path.join(problemsDir, file), 'utf8');
        const parsed = this._normalizeProblem(JSON.parse(raw), path.basename(file, '.json'));
        this.problems.set(parsed._id, parsed);
      } catch (err) {
        console.error(`Failed to parse problem file ${file}:`, err.message);
      }
    }

    // Load tricks
    this.tricks.clear();
    const tricksDir = path.join(resolvedDir, 'tricks');
    const trickFiles = await fsp.readdir(tricksDir);
    for (const file of trickFiles) {
      if (!file.endsWith('.json') || file.startsWith('.')) continue;
      try {
        const raw = await fsp.readFile(path.join(tricksDir, file), 'utf8');
        const parsed = this._normalizeTrick(JSON.parse(raw), path.basename(file, '.json'));
        this.tricks.set(parsed._id, parsed);
      } catch (err) {
        console.error(`Failed to parse trick file ${file}:`, err.message);
      }
    }

    // Load tags
    this.tags.clear();
    const tagsPath = path.join(resolvedDir, 'tags.json');
    let loadedTags = [];
    if (await pathExists(tagsPath)) {
      try {
        const raw = JSON.parse(await fsp.readFile(tagsPath, 'utf8'));
        if (Array.isArray(raw)) loadedTags = raw;
      } catch {
        loadedTags = [];
      }
    }

    for (const t of loadedTags) {
      if (t && t.name && typeof t.name === 'string') {
        const trimmed = t.name.trim();
        if (trimmed) {
          this.tags.set(trimmed.toLowerCase(), {
            name: trimmed,
            category: t.category === 'predefined' ? 'predefined' : 'custom',
            count: typeof t.count === 'number' ? t.count : 0,
            createdAt: toIsoDate(t.createdAt, nowIso),
            updatedAt: toIsoDate(t.updatedAt, nowIso)
          });
        }
      }
    }

    // Ensure predefined topics exist
    let tagsDirty = !(await pathExists(tagsPath));
    for (const topic of PREDEFINED_TOPICS) {
      const key = topic.toLowerCase();
      const existing = this.tags.get(key);
      if (!existing || existing.category !== 'predefined' || existing.name !== topic) {
        this.tags.set(key, {
          name: topic,
          category: 'predefined',
          count: existing?.count || 0,
          createdAt: existing?.createdAt || nowIso,
          updatedAt: nowIso
        });
        tagsDirty = true;
      }
    }

    // Sync custom tags present on loaded problems
    for (const problem of this.problems.values()) {
      for (const ct of problem.customTags || []) {
        const key = ct.toLowerCase();
        if (!this.tags.has(key)) {
          this.tags.set(key, {
            name: ct,
            category: 'custom',
            count: 0,
            createdAt: nowIso,
            updatedAt: nowIso
          });
          tagsDirty = true;
        }
      }
    }

    if (tagsDirty) {
      await this._persistTags();
    }

    this.initialized = true;
  }

  _normalizeProblem(raw = {}, fallbackId = null) {
    const nowIso = new Date().toISOString();
    const id = raw._id ? String(raw._id) : fallbackId || generateId();
    const platform = VALID_PLATFORMS.includes(raw.platform) ? raw.platform : 'Other';
    const difficulty = VALID_DIFFICULTIES.includes(raw.difficulty) ? raw.difficulty : 'Medium';

    const approaches = Array.isArray(raw.approaches) && raw.approaches.length > 0
      ? raw.approaches.map((app) => ({
          id: app.id || crypto.randomUUID(),
          name: (app.name || 'Approach').toString().trim() || 'Approach',
          explanation: app.explanation || '',
          code: app.code || '',
          language: app.language || raw.language || 'C++',
          timeComplexity: app.timeComplexity || '',
          spaceComplexity: app.spaceComplexity || '',
          notes: app.notes || ''
        }))
      : [
          {
            id: crypto.randomUUID(),
            name: 'Optimal',
            explanation: '',
            code: '',
            language: raw.language || 'C++',
            timeComplexity: '',
            spaceComplexity: '',
            notes: ''
          }
        ];

    const revisionHistory = Array.isArray(raw.revisionHistory)
      ? raw.revisionHistory.map((rev) => ({
          id: rev.id || crypto.randomUUID(),
          timestamp: toIsoDate(rev.timestamp, nowIso),
          solveStatus: (rev.solveStatus || '').toString().trim(),
          notes: rev.notes || '',
          variantReviewed: rev.variantReviewed || ''
        }))
      : [];

    return {
      _id: id,
      title: (raw.title || '').toString().trim(),
      problemNumber: (raw.problemNumber || '').toString().trim(),
      platform,
      customPlatformName: platform === 'Other' ? (raw.customPlatformName || '').toString().trim() : '',
      problemUrl: (raw.problemUrl || '').toString().trim(),
      difficulty,
      topics: Array.isArray(raw.topics) ? Array.from(new Set(raw.topics.filter(Boolean).map((t) => t.trim()))) : [],
      customTags: Array.isArray(raw.customTags)
        ? Array.from(new Set(raw.customTags.filter(Boolean).map((t) => t.trim())))
        : [],
      language: raw.language || 'C++',
      firstSolveStatus: (raw.firstSolveStatus || '').toString().trim(),
      confusionNotes: raw.confusionNotes || '',
      firstSolvedAt: toIsoDate(raw.firstSolvedAt, nowIso),
      lastRevisitedAt: toIsoDate(raw.lastRevisitedAt, null),
      revisitCount: typeof raw.revisitCount === 'number' ? raw.revisitCount : revisionHistory.length,
      approaches,
      revisionHistory,
      createdAt: toIsoDate(raw.createdAt, nowIso),
      updatedAt: toIsoDate(raw.updatedAt, nowIso)
    };
  }

  _normalizeTrick(raw = {}, fallbackId = null) {
    const nowIso = new Date().toISOString();
    return {
      _id: raw._id ? String(raw._id) : fallbackId || generateId(),
      title: (raw.title || '').toString().trim(),
      description: (raw.description || '').toString().trim(),
      code: raw.code || '',
      language: (raw.language || 'C++').toString().trim(),
      tags: Array.isArray(raw.tags)
        ? Array.from(new Set(raw.tags.map((t) => t.trim()).filter(Boolean)))
        : [],
      createdAt: toIsoDate(raw.createdAt, nowIso),
      updatedAt: toIsoDate(raw.updatedAt, nowIso)
    };
  }

  async _persistProblem(problem) {
    const filePath = path.join(this.vaultDir, 'problems', `${problem._id}.json`);
    await atomicWriteJson(filePath, problem);
    await this._touchMeta();
  }

  async _deleteProblemFile(id) {
    const filePath = path.join(this.vaultDir, 'problems', `${id}.json`);
    await fsp.unlink(filePath).catch(() => {});
    await this._touchMeta();
  }

  async _persistTrick(trick) {
    const filePath = path.join(this.vaultDir, 'tricks', `${trick._id}.json`);
    await atomicWriteJson(filePath, trick);
    await this._touchMeta();
  }

  async _deleteTrickFile(id) {
    const filePath = path.join(this.vaultDir, 'tricks', `${id}.json`);
    await fsp.unlink(filePath).catch(() => {});
    await this._touchMeta();
  }

  async _persistTags() {
    const tagsPath = path.join(this.vaultDir, 'tags.json');
    const sorted = Array.from(this.tags.values()).sort((a, b) => a.name.localeCompare(b.name));
    await atomicWriteJson(tagsPath, sorted);
  }

  async _touchMeta() {
    if (!this.vaultMeta) return;
    this.vaultMeta.updatedAt = new Date().toISOString();
    await atomicWriteJson(path.join(this.vaultDir, 'vault-meta.json'), this.vaultMeta);
  }

  _syncCustomTagsInMemory(customTags = []) {
    if (!Array.isArray(customTags)) return false;
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const tag of customTags) {
      if (tag && tag.trim()) {
        const trimmed = tag.trim();
        const key = trimmed.toLowerCase();
        if (!this.tags.has(key)) {
          this.tags.set(key, {
            name: trimmed,
            category: 'custom',
            count: 0,
            createdAt: nowIso,
            updatedAt: nowIso
          });
          changed = true;
        }
      }
    }
    return changed;
  }

  // ==================== PROBLEMS ====================

  findDuplicateProblem(platform, customPlatformName, problemNumber, excludeId = null) {
    const targetNum = (problemNumber || '').toString().trim().toLowerCase();
    const targetCustom = (customPlatformName || '').trim().toLowerCase();

    for (const p of this.problems.values()) {
      if (excludeId && p._id === excludeId) continue;
      if (p.problemNumber.toLowerCase() !== targetNum) continue;
      if (platform === 'Other') {
        if (p.platform === 'Other' && (p.customPlatformName || '').toLowerCase() === targetCustom) {
          return p;
        }
      } else if (p.platform === platform) {
        return p;
      }
    }
    return null;
  }

  getProblems(query = {}) {
    const {
      search,
      platform,
      difficulty,
      topic,
      language,
      hasConfusion,
      variant,
      neverRevisited,
      dueRevisionDays,
      firstSolvedStart,
      firstSolvedEnd,
      lastRevisitedStart,
      lastRevisitedEnd,
      sortBy = 'recent',
      page = 1,
      limit = 12
    } = query;

    const allProblems = Array.from(this.problems.values());

    // Distinct filters across whole vault (matches Mongoose distinct behavior)
    const allPlatforms = Array.from(new Set(allProblems.map((p) => p.platform).filter(Boolean)));
    const allLanguages = Array.from(new Set(allProblems.map((p) => p.language).filter(Boolean)));

    const searchRegex = search && search.trim() ? new RegExp(escapeRegex(search.trim()), 'i') : null;
    const variantRegex = variant && variant.trim() ? new RegExp(`^${escapeRegex(variant.trim())}$`, 'i') : null;
    const dueCutoffMs =
      dueRevisionDays && !Number.isNaN(Number(dueRevisionDays))
        ? Date.now() - Number(dueRevisionDays) * 24 * 60 * 60 * 1000
        : null;

    const fsStartMs = firstSolvedStart ? new Date(firstSolvedStart).getTime() : null;
    const fsEndMs = firstSolvedEnd ? new Date(firstSolvedEnd).getTime() : null;
    const lrStartMs = lastRevisitedStart ? new Date(lastRevisitedStart).getTime() : null;
    const lrEndMs = lastRevisitedEnd ? new Date(lastRevisitedEnd).getTime() : null;

    const filtered = allProblems.filter((p) => {
      if (searchRegex) {
        const matched =
          searchRegex.test(p.title) ||
          searchRegex.test(p.problemNumber) ||
          searchRegex.test(p.customPlatformName) ||
          p.topics.some((t) => searchRegex.test(t)) ||
          p.customTags.some((t) => searchRegex.test(t));
        if (!matched) return false;
      }

      if (platform && platform !== 'all') {
        if (platform.startsWith('Other:')) {
          const customName = platform.replace('Other:', '').trim().toLowerCase();
          if (p.platform !== 'Other') return false;
          if (customName && (p.customPlatformName || '').toLowerCase() !== customName) return false;
        } else if (p.platform !== platform) {
          return false;
        }
      }

      if (difficulty && difficulty !== 'all' && p.difficulty !== difficulty) {
        return false;
      }

      if (topic && topic !== 'all') {
        if (!p.topics.includes(topic) && !p.customTags.includes(topic)) {
          return false;
        }
      }

      if (language && language !== 'all' && p.language !== language) {
        return false;
      }

      if (hasConfusion === 'true' && (!p.confusionNotes || p.confusionNotes === '')) {
        return false;
      }

      if (variantRegex && !p.approaches.some((a) => variantRegex.test(a.name))) {
        return false;
      }

      if (neverRevisited === 'true' && p.revisitCount !== 0) {
        return false;
      }

      if (dueCutoffMs !== null) {
        const isDue =
          (p.revisitCount === 0 && new Date(p.firstSolvedAt).getTime() <= dueCutoffMs) ||
          (p.revisitCount > 0 && p.lastRevisitedAt && new Date(p.lastRevisitedAt).getTime() <= dueCutoffMs);
        if (!isDue) return false;
      }

      if (fsStartMs !== null && new Date(p.firstSolvedAt).getTime() < fsStartMs) return false;
      if (fsEndMs !== null && new Date(p.firstSolvedAt).getTime() > fsEndMs) return false;

      if (lrStartMs !== null) {
        if (!p.lastRevisitedAt || new Date(p.lastRevisitedAt).getTime() < lrStartMs) return false;
      }
      if (lrEndMs !== null) {
        if (!p.lastRevisitedAt || new Date(p.lastRevisitedAt).getTime() > lrEndMs) return false;
      }

      return true;
    });

    const compareNullableDatesAsc = (aVal, bVal) => {
      if (!aVal && !bVal) return 0;
      if (!aVal) return -1;
      if (!bVal) return 1;
      return new Date(aVal).getTime() - new Date(bVal).getTime();
    };

    const compareNullableDatesDesc = (aVal, bVal) => {
      if (!aVal && !bVal) return 0;
      if (!aVal) return 1;
      if (!bVal) return -1;
      return new Date(bVal).getTime() - new Date(aVal).getTime();
    };

    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'alpha':
          return a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
        case 'firstSolved':
          return new Date(b.firstSolvedAt).getTime() - new Date(a.firstSolvedAt).getTime();
        case 'firstSolvedOldest':
          return new Date(a.firstSolvedAt).getTime() - new Date(b.firstSolvedAt).getTime();
        case 'recentRevisit': {
          const diff = compareNullableDatesDesc(a.lastRevisitedAt, b.lastRevisitedAt);
          if (diff !== 0) return diff;
          return new Date(b.firstSolvedAt).getTime() - new Date(a.firstSolvedAt).getTime();
        }
        case 'leastRevisit': {
          const diff = compareNullableDatesAsc(a.lastRevisitedAt, b.lastRevisitedAt);
          if (diff !== 0) return diff;
          return new Date(a.firstSolvedAt).getTime() - new Date(b.firstSolvedAt).getTime();
        }
        case 'revisitCount':
          return (b.revisitCount || 0) - (a.revisitCount || 0);
        case 'recent':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 12);
    const total = filtered.length;
    const skip = (pageNum - 1) * limitNum;
    const paged = filtered.slice(skip, skip + limitNum);

    return {
      problems: paged,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1
      },
      availableFilters: {
        platforms: allPlatforms,
        languages: allLanguages
      }
    };
  }

  getProblemById(id) {
    return this.problems.get(id) || null;
  }

  async createProblem(data) {
    return this.enqueue(async () => {
      const nowIso = new Date().toISOString();
      const problem = this._normalizeProblem(
        {
          ...data,
          _id: generateId(),
          createdAt: nowIso,
          updatedAt: nowIso,
          revisionHistory: [],
          revisitCount: 0,
          lastRevisitedAt: null
        }
      );

      this.problems.set(problem._id, problem);
      await this._persistProblem(problem);

      if (this._syncCustomTagsInMemory(problem.customTags)) {
        await this._persistTags();
      }

      return problem;
    });
  }

  async updateProblem(id, updates) {
    return this.enqueue(async () => {
      const existing = this.problems.get(id);
      if (!existing) return null;

      const merged = {
        ...existing,
        ...updates,
        _id: existing._id,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
        // Preserve immutable/historical tracking fields unless explicitly overwritten
        firstSolvedAt: updates.firstSolvedAt ? toIsoDate(updates.firstSolvedAt, existing.firstSolvedAt) : existing.firstSolvedAt,
        lastRevisitedAt: existing.lastRevisitedAt,
        revisitCount: existing.revisitCount,
        revisionHistory: existing.revisionHistory
      };

      const normalized = this._normalizeProblem(merged, existing._id);
      this.problems.set(id, normalized);
      await this._persistProblem(normalized);

      if (this._syncCustomTagsInMemory(normalized.customTags)) {
        await this._persistTags();
      }

      return normalized;
    });
  }

  async saveProblemMutation(id, mutator) {
    return this.enqueue(async () => {
      const existing = this.problems.get(id);
      if (!existing) return null;

      const clone = JSON.parse(JSON.stringify(existing));
      const result = mutator(clone);
      if (result && result.abort) {
        return result;
      }

      clone.updatedAt = new Date().toISOString();
      const normalized = this._normalizeProblem(clone, existing._id);
      this.problems.set(id, normalized);
      await this._persistProblem(normalized);

      return { problem: normalized, extra: result };
    });
  }

  async deleteProblem(id) {
    return this.enqueue(async () => {
      const existing = this.problems.get(id);
      if (!existing) return false;
      this.problems.delete(id);
      await this._deleteProblemFile(id);
      return true;
    });
  }

  // ==================== DASHBOARD STATS ====================

  getDashboardStats() {
    const allProblems = Array.from(this.problems.values());
    const totalProblems = allProblems.length;

    if (totalProblems === 0) {
      return {
        totalProblems: 0,
        totalRevisits: 0,
        dueForRevisionCount: 0,
        neverRevisitedCount: 0,
        byPlatform: [],
        byDifficulty: { Easy: 0, Medium: 0, Hard: 0, Unknown: 0 },
        byTopic: [],
        recentlyAdded: [],
        recentlyRevisited: [],
        revisionDueProblems: []
      };
    }

    const byDifficulty = { Easy: 0, Medium: 0, Hard: 0, Unknown: 0 };
    const platformMap = new Map();
    const topicMap = new Map();
    let totalRevisits = 0;
    let neverRevisitedCount = 0;

    for (const p of allProblems) {
      if (p.difficulty) {
        byDifficulty[p.difficulty] = (byDifficulty[p.difficulty] || 0) + 1;
      }

      const platLabel =
        p.platform === 'Other'
          ? p.customPlatformName
            ? `Other: ${p.customPlatformName}`
            : 'Other'
          : p.platform;
      platformMap.set(platLabel, (platformMap.get(platLabel) || 0) + 1);

      const allTags = new Set([...(p.topics || []), ...(p.customTags || [])]);
      for (const t of allTags) {
        topicMap.set(t, (topicMap.get(t) || 0) + 1);
      }

      const revCount = p.revisitCount || 0;
      totalRevisits += revCount;
      if (revCount === 0) neverRevisitedCount += 1;
    }

    const byPlatform = Array.from(platformMap.entries())
      .map(([platform, count]) => ({
        platform,
        count,
        percentage: Math.round((count / totalProblems) * 100)
      }))
      .sort((a, b) => b.count - a.count);

    const byTopic = Array.from(topicMap.entries())
      .map(([topic, count]) => ({ topic, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);

    const pickSummary = (p) => ({
      _id: p._id,
      title: p.title,
      problemNumber: p.problemNumber,
      platform: p.platform,
      customPlatformName: p.customPlatformName,
      difficulty: p.difficulty,
      topics: p.topics,
      customTags: p.customTags,
      firstSolvedAt: p.firstSolvedAt,
      lastRevisitedAt: p.lastRevisitedAt,
      revisitCount: p.revisitCount,
      createdAt: p.createdAt
    });

    const recentlyAdded = [...allProblems]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6)
      .map(pickSummary);

    const recentlyRevisited = allProblems
      .filter((p) => p.revisitCount > 0 && p.lastRevisitedAt)
      .sort((a, b) => new Date(b.lastRevisitedAt).getTime() - new Date(a.lastRevisitedAt).getTime())
      .slice(0, 6)
      .map(pickSummary);

    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const dueProblems = allProblems.filter(
      (p) =>
        (p.revisitCount === 0 && new Date(p.firstSolvedAt).getTime() <= sevenDaysAgoMs) ||
        (p.revisitCount > 0 && p.lastRevisitedAt && new Date(p.lastRevisitedAt).getTime() <= sevenDaysAgoMs)
    );

    const dueForRevisionCount = dueProblems.length;
    const revisionDueProblems = dueProblems
      .sort((a, b) => {
        if (!a.lastRevisitedAt && b.lastRevisitedAt) return -1;
        if (a.lastRevisitedAt && !b.lastRevisitedAt) return 1;
        if (a.lastRevisitedAt && b.lastRevisitedAt) {
          const diff = new Date(a.lastRevisitedAt).getTime() - new Date(b.lastRevisitedAt).getTime();
          if (diff !== 0) return diff;
        }
        return new Date(a.firstSolvedAt).getTime() - new Date(b.firstSolvedAt).getTime();
      })
      .slice(0, 6)
      .map(pickSummary);

    return {
      totalProblems,
      totalRevisits,
      dueForRevisionCount,
      neverRevisitedCount,
      byPlatform,
      byDifficulty,
      byTopic,
      recentlyAdded,
      recentlyRevisited,
      revisionDueProblems
    };
  }

  // ==================== TAGS ====================

  async getTags() {
    let dirty = false;
    const nowIso = new Date().toISOString();
    for (const p of this.problems.values()) {
      for (const ct of p.customTags || []) {
        if (ct && !this.tags.has(ct.toLowerCase())) {
          this.tags.set(ct.toLowerCase(), {
            name: ct,
            category: 'custom',
            count: 0,
            createdAt: nowIso,
            updatedAt: nowIso
          });
          dirty = true;
        }
      }
    }
    if (dirty) {
      await this.enqueue(() => this._persistTags());
    }

    const customTags = Array.from(this.tags.values())
      .filter((t) => t.category === 'custom')
      .map((t) => t.name)
      .sort();

    return {
      predefined: PREDEFINED_TOPICS,
      customTags
    };
  }

  async createTag(name) {
    return this.enqueue(async () => {
      const trimmed = name.trim();
      const isPredefined = PREDEFINED_TOPICS.some(
        (topic) => topic.toLowerCase() === trimmed.toLowerCase()
      );
      if (isPredefined) {
        return {
          alreadyPredefined: true,
          tag: { name: trimmed, category: 'predefined' }
        };
      }

      const key = trimmed.toLowerCase();
      let tag = this.tags.get(key);
      if (!tag) {
        const nowIso = new Date().toISOString();
        tag = {
          name: trimmed,
          category: 'custom',
          count: 0,
          createdAt: nowIso,
          updatedAt: nowIso
        };
        this.tags.set(key, tag);
        await this._persistTags();
      }
      return { alreadyPredefined: false, tag };
    });
  }

  // ==================== TRICKS ====================

  getTricks(query = {}) {
    const { search, tag, language } = query;
    const searchRegex = search && search.trim() ? new RegExp(escapeRegex(search.trim()), 'i') : null;

    return Array.from(this.tricks.values())
      .filter((t) => {
        if (searchRegex) {
          const matched =
            searchRegex.test(t.title) ||
            searchRegex.test(t.description) ||
            searchRegex.test(t.code) ||
            t.tags.some((tg) => searchRegex.test(tg));
          if (!matched) return false;
        }
        if (tag && tag.trim() && !t.tags.includes(tag.trim())) {
          return false;
        }
        if (language && language.trim() && language !== 'All' && t.language !== language.trim()) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getTrickById(id) {
    return this.tricks.get(id) || null;
  }

  async createTrick(data) {
    return this.enqueue(async () => {
      const nowIso = new Date().toISOString();
      const trick = this._normalizeTrick({
        ...data,
        _id: generateId(),
        createdAt: nowIso,
        updatedAt: nowIso
      });
      this.tricks.set(trick._id, trick);
      await this._persistTrick(trick);
      return trick;
    });
  }

  async updateTrick(id, updates) {
    return this.enqueue(async () => {
      const existing = this.tricks.get(id);
      if (!existing) return null;

      const updated = this._normalizeTrick(
        {
          ...existing,
          ...updates,
          _id: existing._id,
          createdAt: existing.createdAt,
          updatedAt: new Date().toISOString()
        },
        existing._id
      );

      this.tricks.set(id, updated);
      await this._persistTrick(updated);
      return updated;
    });
  }

  async deleteTrick(id) {
    return this.enqueue(async () => {
      const existing = this.tricks.get(id);
      if (!existing) return false;
      this.tricks.delete(id);
      await this._deleteTrickFile(id);
      return true;
    });
  }

  // ==================== VAULT PORTABILITY & BACKUP ====================

  async getVaultInfo() {
    const dirStats = await getDirStats(this.vaultDir);
    const customTagCount = Array.from(this.tags.values()).filter((t) => t.category === 'custom').length;

    return {
      vaultDir: this.vaultDir,
      isPortable: this.isPortable,
      vaultMeta: this.vaultMeta,
      counts: {
        problems: this.problems.size,
        tricks: this.tricks.size,
        customTags: customTagCount,
        totalTags: this.tags.size
      },
      storage: {
        totalBytes: dirStats.totalBytes,
        fileCount: dirStats.fileCount
      }
    };
  }

  exportBundle() {
    const problems = Array.from(this.problems.values()).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const tricks = Array.from(this.tricks.values()).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const tags = Array.from(this.tags.values()).sort((a, b) => a.name.localeCompare(b.name));

    return {
      format: 'dsa-vault-portable-bundle',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      vaultMeta: this.vaultMeta,
      problems,
      tricks,
      tags
    };
  }

  async _createSafetyBackup(label = 'auto-backup') {
    const backupsDir = path.join(this.vaultDir, '.backups');
    await fsp.mkdir(backupsDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupsDir, `${label}-${stamp}.json`);
    await atomicWriteJson(backupFile, this.exportBundle());
    return backupFile;
  }

  async _clearVaultDataInPlace() {
    for (const id of this.problems.keys()) {
      await fsp.unlink(path.join(this.vaultDir, 'problems', `${id}.json`)).catch(() => {});
    }
    for (const id of this.tricks.keys()) {
      await fsp.unlink(path.join(this.vaultDir, 'tricks', `${id}.json`)).catch(() => {});
    }
    this.problems.clear();
    this.tricks.clear();
    this.tags.clear();

    const nowIso = new Date().toISOString();
    for (const topic of PREDEFINED_TOPICS) {
      this.tags.set(topic.toLowerCase(), {
        name: topic,
        category: 'predefined',
        count: 0,
        createdAt: nowIso,
        updatedAt: nowIso
      });
    }
    await this._persistTags();
  }

  async clearAll() {
    return this.enqueue(async () => {
      await this._clearVaultDataInPlace();
      await this._touchMeta();
      return {
        problemsRemaining: this.problems.size,
        tricksRemaining: this.tricks.size
      };
    });
  }

  async importBundle(bundle, { mode = 'merge' } = {}) {
    if (!bundle || typeof bundle !== 'object') {
      throw new Error('Invalid vault bundle format');
    }
    const incomingProblems = Array.isArray(bundle.problems) ? bundle.problems : [];
    const incomingTricks = Array.isArray(bundle.tricks) ? bundle.tricks : [];
    const incomingTags = Array.isArray(bundle.tags) ? bundle.tags : [];

    return this.enqueue(async () => {
      let backupPath = null;
      if (mode === 'replace') {
        if (this.problems.size > 0 || this.tricks.size > 0) {
          backupPath = await this._createSafetyBackup('pre-replace');
        }
        await this._clearVaultDataInPlace();
      }

      const summary = {
        mode,
        backupPath,
        importedProblems: 0,
        skippedProblems: 0,
        importedTricks: 0,
        skippedTricks: 0,
        importedTags: 0
      };

      // Import tags first
      const nowIso = new Date().toISOString();
      for (const t of incomingTags) {
        if (!t || !t.name) continue;
        const trimmed = t.name.toString().trim();
        if (!trimmed) continue;
        const key = trimmed.toLowerCase();
        if (!this.tags.has(key)) {
          this.tags.set(key, {
            name: trimmed,
            category: t.category === 'predefined' ? 'predefined' : 'custom',
            count: t.count || 0,
            createdAt: toIsoDate(t.createdAt, nowIso),
            updatedAt: nowIso
          });
          summary.importedTags += 1;
        }
      }

      // Import problems
      for (const rawProb of incomingProblems) {
        if (!rawProb || !rawProb.title || !rawProb.problemNumber) {
          summary.skippedProblems += 1;
          continue;
        }
        const normalized = this._normalizeProblem(rawProb);
        const dupById = this.problems.has(normalized._id);
        const dupByKey = this.findDuplicateProblem(
          normalized.platform,
          normalized.customPlatformName,
          normalized.problemNumber
        );

        if (dupById || dupByKey) {
          summary.skippedProblems += 1;
          continue;
        }

        this.problems.set(normalized._id, normalized);
        await this._persistProblem(normalized);
        if (this._syncCustomTagsInMemory(normalized.customTags)) {
          summary.importedTags += 1;
        }
        summary.importedProblems += 1;
      }

      // Import tricks
      for (const rawTrick of incomingTricks) {
        if (!rawTrick || !rawTrick.title) {
          summary.skippedTricks += 1;
          continue;
        }
        const normalized = this._normalizeTrick(rawTrick);
        const dupById = this.tricks.has(normalized._id);
        const dupByContent = Array.from(this.tricks.values()).some(
          (t) =>
            t.title.toLowerCase() === normalized.title.toLowerCase() &&
            t.language === normalized.language &&
            t.code === normalized.code
        );

        if (dupById || dupByContent) {
          summary.skippedTricks += 1;
          continue;
        }

        this.tricks.set(normalized._id, normalized);
        await this._persistTrick(normalized);
        summary.importedTricks += 1;
      }

      await this._persistTags();
      await this._touchMeta();

      return summary;
    });
  }

  async readBundleFromDirectory(sourceDir) {
    const targetDir = await this.resolveVaultTargetDir(sourceDir);
    const problemsDir = path.join(targetDir, 'problems');
    const tricksDir = path.join(targetDir, 'tricks');
    const tagsPath = path.join(targetDir, 'tags.json');
    const metaPath = path.join(targetDir, 'vault-meta.json');

    const hasProblems = await pathExists(problemsDir);
    const hasMeta = await pathExists(metaPath);
    if (!hasProblems && !hasMeta) {
      throw new Error('Selected folder does not appear to be a GOAT Vault data folder (missing problems/ or vault-meta.json).');
    }

    const problems = [];
    if (hasProblems) {
      const files = await fsp.readdir(problemsDir);
      for (const file of files) {
        if (!file.endsWith('.json') || file.startsWith('.')) continue;
        const data = JSON.parse(await fsp.readFile(path.join(problemsDir, file), 'utf8'));
        problems.push(this._normalizeProblem(data, path.basename(file, '.json')));
      }
    }

    const tricks = [];
    if (await pathExists(tricksDir)) {
      const files = await fsp.readdir(tricksDir);
      for (const file of files) {
        if (!file.endsWith('.json') || file.startsWith('.')) continue;
        const data = JSON.parse(await fsp.readFile(path.join(tricksDir, file), 'utf8'));
        tricks.push(this._normalizeTrick(data, path.basename(file, '.json')));
      }
    }

    let tags = [];
    if (await pathExists(tagsPath)) {
      const raw = JSON.parse(await fsp.readFile(tagsPath, 'utf8'));
      if (Array.isArray(raw)) tags = raw;
    }

    let vaultMeta = null;
    if (hasMeta) {
      vaultMeta = JSON.parse(await fsp.readFile(metaPath, 'utf8'));
    }

    return {
      format: 'dsa-vault-portable-bundle',
      schemaVersion: 1,
      resolvedDir: targetDir,
      vaultMeta,
      problems,
      tricks,
      tags
    };
  }

  async switchVaultDir(targetDir, { mode = 'use-target' } = {}) {
    return this.enqueue(async () => {
      const currentSnapshot = this.exportBundle();
      const resolvedTarget =
        mode === 'use-target' ? await this.resolveVaultTargetDir(targetDir) : path.resolve(targetDir);

      if (resolvedTarget === this.vaultDir) {
        return { vaultDir: this.vaultDir, switched: false };
      }

      if (mode === 'copy-current') {
        await fsp.mkdir(path.join(resolvedTarget, 'problems'), { recursive: true });
        await fsp.mkdir(path.join(resolvedTarget, 'tricks'), { recursive: true });
        await atomicWriteJson(path.join(resolvedTarget, 'vault-meta.json'), {
          ...currentSnapshot.vaultMeta,
          updatedAt: new Date().toISOString()
        });
        await atomicWriteJson(path.join(resolvedTarget, 'tags.json'), currentSnapshot.tags);
        for (const p of currentSnapshot.problems) {
          await atomicWriteJson(path.join(resolvedTarget, 'problems', `${p._id}.json`), p);
        }
        for (const t of currentSnapshot.tricks) {
          await atomicWriteJson(path.join(resolvedTarget, 'tricks', `${t._id}.json`), t);
        }
      }

      await this._loadFromDisk(resolvedTarget, false);
      return {
        vaultDir: this.vaultDir,
        switched: true,
        counts: {
          problems: this.problems.size,
          tricks: this.tricks.size
        }
      };
    });
  }
}

module.exports = new DiskStore();
module.exports.DiskStore = DiskStore;
module.exports.generateId = generateId;
