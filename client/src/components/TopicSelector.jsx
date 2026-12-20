import React, { useState, useEffect, useRef } from 'react';
import { Tag as TagIcon, X, Plus, Check } from 'lucide-react';
import { PREDEFINED_TOPICS } from '../utils/helpers';
import { tagService } from '../services/api';

export const TopicSelector = ({
  selectedTopics = [],
  selectedCustomTags = [],
  onChangeTopics,
  onChangeCustomTags
}) => {
  const [allCustomTags, setAllCustomTags] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  // Dedicated inline custom tag input shown when "Other" is selected
  const [showOtherInput, setShowOtherInput] = useState(false);
  const [otherTagValue, setOtherTagValue] = useState('');
  const containerRef = useRef(null);
  const otherInputRef = useRef(null);

  useEffect(() => {
    const fetchTags = async () => {
      try {
        const res = await tagService.getTags();
        if (res.success && res.customTags) {
          setAllCustomTags(res.customTags);
        }
      } catch (err) {
        console.error('Failed to load custom tags:', err);
      }
    };
    fetchTags();
  }, []);

  useEffect(() => {
    if (showOtherInput && otherInputRef.current) {
      otherInputRef.current.focus();
    }
  }, [showOtherInput]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const cleanInput = inputValue.trim().toLowerCase();

  const filteredPredefined = PREDEFINED_TOPICS.filter((t) =>
    t.toLowerCase().includes(cleanInput)
  );

  const filteredCustom = allCustomTags.filter(
    (t) =>
      t.toLowerCase().includes(cleanInput) &&
      !PREDEFINED_TOPICS.some((p) => p.toLowerCase() === t.toLowerCase())
  );

  const isExactMatch =
    PREDEFINED_TOPICS.some((t) => t.toLowerCase() === cleanInput) ||
    allCustomTags.some((t) => t.toLowerCase() === cleanInput);

  const canCreateNew = cleanInput.length > 0 && !isExactMatch;

  const handleToggleTopic = (topic) => {
    // Selecting "Other" reveals the custom tag text input
    if (topic === 'Other') {
      if (selectedTopics.includes('Other')) {
        onChangeTopics(selectedTopics.filter((t) => t !== 'Other'));
        setShowOtherInput(false);
      } else {
        setShowOtherInput(true);
        setIsOpen(false);
      }
      return;
    }

    if (selectedTopics.includes(topic)) {
      onChangeTopics(selectedTopics.filter((t) => t !== topic));
    } else {
      onChangeTopics([...selectedTopics, topic]);
    }
  };

  const handleToggleCustomTag = (tag) => {
    if (selectedCustomTags.includes(tag)) {
      onChangeCustomTags(selectedCustomTags.filter((t) => t !== tag));
    } else {
      onChangeCustomTags([...selectedCustomTags, tag]);
    }
  };

  const handleCreateCustomTag = async (tagName) => {
    const trimmed = tagName.trim();
    if (!trimmed) return;

    const matchedPredefined = PREDEFINED_TOPICS.find(
      (p) => p.toLowerCase() === trimmed.toLowerCase() && p !== 'Other'
    );

    if (matchedPredefined) {
      if (!selectedTopics.includes(matchedPredefined)) {
        onChangeTopics([...selectedTopics, matchedPredefined]);
      }
    } else {
      if (!selectedCustomTags.includes(trimmed)) {
        onChangeCustomTags([...selectedCustomTags, trimmed]);
      }
      if (!allCustomTags.includes(trimmed)) {
        setAllCustomTags([...allCustomTags, trimmed]);
        tagService.createTag(trimmed).catch(() => {});
      }
    }

    setInputValue('');
  };

  const handleAddOtherTag = () => {
    const trimmed = otherTagValue.trim();
    if (!trimmed) return;
    handleCreateCustomTag(trimmed);
    setOtherTagValue('');
    setShowOtherInput(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (canCreateNew) {
        handleCreateCustomTag(inputValue);
      } else if (
        filteredPredefined.length > 0 &&
        filteredPredefined[0] === 'Other'
      ) {
        setShowOtherInput(true);
        setIsOpen(false);
        setInputValue('');
      } else if (
        filteredPredefined.length > 0 &&
        !selectedTopics.includes(filteredPredefined[0])
      ) {
        handleToggleTopic(filteredPredefined[0]);
        setInputValue('');
      } else if (
        filteredCustom.length > 0 &&
        !selectedCustomTags.includes(filteredCustom[0])
      ) {
        handleToggleCustomTag(filteredCustom[0]);
        setInputValue('');
      }
    }
  };

  return (
    <div className="relative w-full space-y-2.5" ref={containerRef}>
      {/* Selected Tags Display */}
      <div className="flex flex-wrap items-center gap-1.5 p-2 min-h-[46px] rounded-lg border border-white/10 bg-[#0b0b0b] focus-within:border-[#f25c19] transition-colors">
        {selectedTopics.map((topic) => (
          <span
            key={`topic-${topic}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-[#181818] text-[#f3f0eb] border border-white/15"
          >
            <span>{topic}</span>
            <button
              type="button"
              onClick={() => handleToggleTopic(topic)}
              className="text-neutral-400 hover:text-white p-0.5 rounded transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}

        {selectedCustomTags.map((tag) => (
          <span
            key={`tag-${tag}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-[#1f1610] text-[#fb923c] border border-[#f25c19]/30"
          >
            <TagIcon className="w-2.5 h-2.5 opacity-80" />
            <span>#{tag}</span>
            <button
              type="button"
              onClick={() => handleToggleCustomTag(tag)}
              className="text-[#fb923c]/80 hover:text-white p-0.5 rounded transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}

        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={
            selectedTopics.length === 0 && selectedCustomTags.length === 0
              ? 'Select patterns/topics or pick Other for custom tag...'
              : 'Add more topics or custom tags...'
          }
          className="flex-1 min-w-[180px] bg-transparent text-sm text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none px-1 py-0.5 !border-0 !shadow-none"
        />
      </div>

      {/* Inline Custom Tag Input revealed when user picks "Other" */}
      {showOtherInput && (
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2.5 rounded-lg border border-[#f25c19]/40 bg-[#14110f]">
          <TagIcon className="w-3.5 h-3.5 text-[#f25c19] shrink-0" />
          <input
            ref={otherInputRef}
            type="text"
            value={otherTagValue}
            onChange={(e) => setOtherTagValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddOtherTag();
              } else if (e.key === 'Escape') {
                setShowOtherInput(false);
                setOtherTagValue('');
              }
            }}
            placeholder="Type custom tag or pattern name (e.g. Meet in the Middle, Mo's Algorithm)..."
            className="flex-1 min-w-[180px] text-xs sm:text-sm bg-[#0b0b0b] border border-white/10 rounded-md px-3 py-1.5 text-[#f3f0eb] placeholder:text-neutral-600 focus:outline-none focus:border-[#f25c19]"
          />
          <button
            type="button"
            onClick={handleAddOtherTag}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#f25c19] hover:bg-[#ff6d2c] text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Tag</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowOtherInput(false);
              setOtherTagValue('');
            }}
            className="p-1.5 rounded-md text-neutral-500 hover:text-white transition-colors"
            title="Cancel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-30 mt-1 w-full bg-[#111111] rounded-xl border border-white/15 shadow-2xl max-h-72 overflow-y-auto p-2.5">
          {canCreateNew && (
            <div className="mb-2 pb-2 border-b border-white/10">
              <button
                type="button"
                onClick={() => handleCreateCustomTag(inputValue)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[#fb923c] bg-[#1f1610] hover:bg-[#2a1d14] border border-[#f25c19]/30 rounded-lg transition-colors text-left"
              >
                <span className="flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  Create custom tag: <strong className="font-semibold text-white">"{inputValue.trim()}"</strong>
                </span>
                <span className="font-mono text-[10px] text-[#fb923c]/80 uppercase">Press Enter</span>
              </button>
            </div>
          )}

          {/* Predefined Topics Section */}
          <div className="mb-3">
            <div className="px-2 py-1 font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider">
              Patterns &amp; Topics
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 mt-1">
              {filteredPredefined.map((topic) => {
                const isSelected = selectedTopics.includes(topic);
                const isOther = topic === 'Other';
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => handleToggleTopic(topic)}
                    className={`flex items-center justify-between px-2.5 py-1.5 text-xs rounded-md text-left transition-colors ${
                      isOther
                        ? 'border border-dashed border-[#f25c19]/40 text-[#fb923c] hover:bg-[#1f1610]'
                        : isSelected
                        ? 'bg-[#f25c19] text-white font-medium'
                        : 'text-neutral-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="truncate">
                      {isOther ? 'Other (Custom tag...)' : topic}
                    </span>
                    {isSelected && !isOther && <Check className="w-3 h-3 flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
            {filteredPredefined.length === 0 && (
              <div className="text-xs text-neutral-500 px-2 py-1 italic">
                No matching topics
              </div>
            )}
          </div>

          {/* Reusable Custom Tags Section */}
          {filteredCustom.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <div className="px-2 py-1 font-mono text-[10.5px] text-neutral-500 uppercase tracking-wider">
                Saved Custom Tags
              </div>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {filteredCustom.map((tag) => {
                  const isSelected = selectedCustomTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleCustomTag(tag)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors border ${
                        isSelected
                          ? 'bg-[#f25c19] text-white border-[#f25c19] font-medium'
                          : 'bg-[#181818] text-[#fb923c] hover:bg-[#222222] border-white/10'
                      }`}
                    >
                      <TagIcon className="w-2.5 h-2.5 opacity-75" />
                      <span>#{tag}</span>
                      {isSelected && <Check className="w-3 h-3 ml-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
