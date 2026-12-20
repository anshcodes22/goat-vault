export const PREDEFINED_TOPICS = [
  'Arrays',
  'Strings',
  'Hashing',
  'Binary Search',
  'Two Pointers',
  'Sliding Window',
  'Linked Lists',
  'Stacks',
  'Queues',
  'Trees',
  'Binary Search Trees',
  'Heaps',
  'Graphs',
  'Dynamic Programming',
  'Greedy',
  'Backtracking',
  'Recursion',
  'Sorting',
  'Bit Manipulation',
  'Tries',
  'Disjoint Set Union',
  'Topological Sort',
  'Shortest Paths',
  'Segment Trees',
  'Fenwick Trees',
  'Math',
  'Number Theory',
  'Prefix Sums',
  'Monotonic Stack',
  'Other'
];

export const SUPPORTED_PLATFORMS = [
  'LeetCode',
  'TakeUForward',
  'AtCoder',
  'CodeChef',
  'Codeforces',
  'CSES',
  'Other'
];

export const SUPPORTED_LANGUAGES = [
  { value: 'C++', label: 'C++', monaco: 'cpp' },
  { value: 'Java', label: 'Java', monaco: 'java' },
  { value: 'Python', label: 'Python', monaco: 'python' },
  { value: 'JavaScript', label: 'JavaScript', monaco: 'javascript' },
  { value: 'TypeScript', label: 'TypeScript', monaco: 'typescript' },
  { value: 'Rust', label: 'Rust', monaco: 'rust' },
  { value: 'Go', label: 'Go', monaco: 'go' },
  { value: 'C', label: 'C', monaco: 'c' }
];

export const formatDate = (dateString, includeTime = false) => {
  if (!dateString) return 'Never';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid date';

  const options = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {})
  };

  return new Intl.DateTimeFormat(undefined, options).format(date);
};

export const formatRelativeTime = (dateString) => {
  if (!dateString) return 'Never';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Invalid date';

  const now = new Date();
  const diffInMs = now - date;
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInDays === 0) {
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    if (diffInHours === 0) {
      const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
      return diffInMinutes <= 1 ? 'Just now' : `${diffInMinutes} mins ago`;
    }
    return `${diffInHours} hr${diffInHours > 1 ? 's' : ''} ago`;
  }
  if (diffInDays === 1) return 'Yesterday';
  if (diffInDays < 30) return `${diffInDays} days ago`;
  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) return `${diffInMonths} mo${diffInMonths > 1 ? 's' : ''} ago`;
  const diffInYears = Math.floor(diffInDays / 365);
  return `${diffInYears} yr${diffInYears > 1 ? 's' : ''} ago`;
};

export const getDifficultyStyle = (difficulty) => {
  switch (difficulty) {
    case 'Easy':
      return {
        bg: 'bg-[#131d18] text-emerald-400 border-emerald-500/25',
        dot: 'bg-emerald-400',
        badge: 'bg-[#131d18] text-emerald-400'
      };
    case 'Medium':
      return {
        bg: 'bg-[#1f1610] text-[#fb923c] border-[#f25c19]/30',
        dot: 'bg-[#f25c19]',
        badge: 'bg-[#1f1610] text-[#fb923c]'
      };
    case 'Hard':
      return {
        bg: 'bg-[#211214] text-rose-400 border-rose-500/30',
        dot: 'bg-rose-400',
        badge: 'bg-[#211214] text-rose-400'
      };
    default:
      return {
        bg: 'bg-[#1a1a1a] text-neutral-300 border-white/15',
        dot: 'bg-neutral-400',
        badge: 'bg-[#1a1a1a] text-neutral-300'
      };
  }
};

export const getPlatformBadgeStyle = (platform) => {
  switch (platform) {
    case 'LeetCode':
      return 'bg-[#1a1510] text-[#fb923c] border-[#f25c19]/30';
    case 'TakeUForward':
    case 'TUF':
      return 'bg-[#1a1a1a] text-[#f3f0eb] border-white/20';
    case 'Codeforces':
    case 'CF':
      return 'bg-[#1c1414] text-[#fca5a5] border-white/15';
    case 'CodeChef':
      return 'bg-[#1a1612] text-[#fdba74] border-white/15';
    case 'AtCoder':
      return 'bg-[#1a1a1a] text-neutral-200 border-white/20';
    case 'CSES':
      return 'bg-[#161616] text-neutral-300 border-white/15';
    default:
      return 'bg-[#181818] text-neutral-300 border-white/15';
  }
};

export const isVariantFilled = (variant) => {
  if (!variant) return false;
  return Boolean(
    (variant.code && variant.code.trim().length > 0) ||
    (variant.explanation && variant.explanation.trim().length > 0) ||
    (variant.timeComplexity && variant.timeComplexity.trim().length > 0) ||
    (variant.spaceComplexity && variant.spaceComplexity.trim().length > 0) ||
    (variant.notes && variant.notes.trim().length > 0)
  );
};

export const getFilledVariants = (approaches = []) => {
  if (!Array.isArray(approaches)) return [];
  return approaches.filter(isVariantFilled);
};

