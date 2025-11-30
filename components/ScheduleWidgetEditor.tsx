
import React, { useState } from 'react';
import type { ScheduleWidgetContent } from '../types';

type ScheduleDayKey = Exclude<keyof ScheduleWidgetContent, 'colorMappings'>;

interface DayInputProps {
  day: ScheduleDayKey;
}

interface ScheduleWidgetEditorProps {
  content: ScheduleWidgetContent;
  onChange: (newContent: ScheduleWidgetContent) => void;
}

const REMINDER_OPTIONS = [
    { value: 'none', label: 'No reminder' },
    { value: 'at_time', label: 'At time' },
    { value: '5m', label: '5m before' },
    { value: '10m', label: '10m before' },
    { value: '15m', label: '15m before' },
    { value: '30m', label: '30m before' },
    { value: '1h', label: '1h before' },
    { value: '2h', label: '2h before' },
    { value: '1d', label: '1d before' },
];

const COLOR_PALETTE: Record<string, { name: string; border: string; bg: string; text: string; tag: string }> = {
    indigo: { name: 'Default (Indigo)', border: 'border-indigo-500/70', bg: 'bg-slate-700/30 hover:bg-slate-700/50', text: 'text-slate-200', tag: 'text-indigo-200 bg-indigo-900/40 border-indigo-500/20' },
    blue: { name: 'Blue', border: 'border-blue-500', bg: 'bg-blue-500/10 hover:bg-blue-500/20', text: 'text-blue-100', tag: 'text-blue-200 bg-blue-900/40 border-blue-500/20' },
    green: { name: 'Green', border: 'border-green-500', bg: 'bg-green-500/10 hover:bg-green-500/20', text: 'text-green-100', tag: 'text-green-200 bg-green-900/40 border-green-500/20' },
    red: { name: 'Red', border: 'border-red-500', bg: 'bg-red-500/10 hover:bg-red-500/20', text: 'text-red-100', tag: 'text-red-200 bg-red-900/40 border-red-500/20' },
    purple: { name: 'Purple', border: 'border-purple-500', bg: 'bg-purple-500/10 hover:bg-purple-500/20', text: 'text-purple-100', tag: 'text-purple-200 bg-purple-900/40 border-purple-500/20' },
    orange: { name: 'Orange', border: 'border-orange-500', bg: 'bg-orange-500/10 hover:bg-orange-500/20', text: 'text-orange-100', tag: 'text-orange-200 bg-orange-900/40 border-orange-500/20' },
    pink: { name: 'Pink', border: 'border-pink-500', bg: 'bg-pink-500/10 hover:bg-pink-500/20', text: 'text-pink-100', tag: 'text-pink-200 bg-pink-900/40 border-pink-500/20' },
    teal: { name: 'Teal', border: 'border-teal-500', bg: 'bg-teal-500/10 hover:bg-teal-500/20', text: 'text-teal-100', tag: 'text-teal-200 bg-teal-900/40 border-teal-500/20' },
    yellow: { name: 'Yellow', border: 'border-yellow-500', bg: 'bg-yellow-500/10 hover:bg-yellow-500/20', text: 'text-yellow-100', tag: 'text-yellow-200 bg-yellow-900/40 border-yellow-500/20' },
};

const DayInput: React.FC<DayInputProps & { value: string; handleChange: (day: ScheduleDayKey, value: string) => void; }> = ({ day, value, handleChange }) => (
    <div>
      <label htmlFor={day} className="block text-sm font-medium text-slate-400 mb-1 capitalize">{day}</label>
      <textarea
        id={day}
        name={day}
        value={value}
        onChange={(e) => handleChange(day, e.target.value)}
        placeholder={`e.g., 9:00 AM - 11:00 AM Class [r:10m]\n12:00 PM Lunch`}
        rows={5}
        className="w-full bg-slate-900/50 border border-slate-700 rounded-md px-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm resize-none"
      />
    </div>
);

const parseScheduleLine = (line: string) => {
    let text = line;
    let reminder = 'none';

    // Extract reminder tag [r:value]
    const reminderMatch = text.match(/\[r:([^\]]+)\]/);
    if (reminderMatch) {
        reminder = reminderMatch[1];
        text = text.replace(reminderMatch[0], '');
    }

    // Regex Definitions
    // Strict time token: 9:00, 9:00am, 9am, 14:00 (Requires Colon or AM/PM)
    const timePt = String.raw`\b(?:\d{1,2}:\d{2}(?:\s*[aApP][mM])?|\d{1,2}\s*[aApP][mM])\b`;
    
    // Explicit Range: "StrictTime - StrictTime" or "StrictTime to StrictTime"
    const explicitRangeRegex = new RegExp(String.raw`(${timePt})\s*(?:-|–|to)\s*(${timePt})`, 'i');
    
    // Suffix Range: "Number - StrictTime" (e.g. 9-10am)
    const suffixRangeRegex = new RegExp(String.raw`\b(\d{1,2})\s*(?:-|–)\s*(${timePt})`, 'i');

    // Single Strict Time
    const singleTimeRegex = new RegExp(String.raw`(${timePt})`, 'i');

    let timeRange = '';
    let description = text;
  
    // Try matching ranges first
    let match = description.match(explicitRangeRegex);
    if (match) {
        timeRange = match[0];
        description = description.replace(match[0], '');
    } else {
        match = description.match(suffixRangeRegex);
        if (match) {
            timeRange = match[0];
            description = description.replace(match[0], '');
        } else {
            match = description.match(singleTimeRegex);
            if (match) {
                timeRange = match[0];
                description = description.replace(match[0], '');
            }
        }
    }
    
    // Cleanup description
    description = description.replace(/^\s*[-–,]\s*/, '').replace(/\s*[-–,]\s*$/, '').trim();
    description = description.replace(/\s+at\s*$/i, '').trim(); 
    description = description.replace(/\s+/g, ' '); // Collapse spaces
    
    return { timeRange, description: description || text.trim(), reminder };
};

const buildScheduleLine = (timeRange: string, description: string, reminder: string) => {
    const parts = [];
    if (timeRange.trim()) parts.push(timeRange.trim());
    if (description.trim()) parts.push(description.trim());
    
    let line = parts.join(' ');
    
    if (reminder && reminder !== 'none') {
        line += ` [r:${reminder}]`;
    }
    return line;
};

const ScheduleWidgetEditor: React.FC<ScheduleWidgetEditorProps> = ({ content, onChange }) => {
  const [isVisualMode, setIsVisualMode] = useState(false);
  const [showColorSettings, setShowColorSettings] = useState(false);
  const [editingItem, setEditingItem] = useState<{ day: ScheduleDayKey, index: number } | null>(null);
  const [editValues, setEditValues] = useState({ timeRange: '', description: '', reminder: 'none' });
  const [newColorRule, setNewColorRule] = useState({ keyword: '', color: 'blue' });
  
  const handleChange = (day: ScheduleDayKey, value: string) => {
    onChange({
      ...content,
      [day]: value,
    });
  };

  const handleLineUpdate = (day: ScheduleDayKey, index: number, newLine: string) => {
      const currentContent = content[day] || '';
      const lines = currentContent.split('\n');
      if (index >= 0 && index < lines.length) {
          lines[index] = newLine;
          handleChange(day, lines.join('\n'));
      }
  };

  const updateReminder = (day: ScheduleDayKey, index: number, rawLine: string, newReminder: string) => {
      // Remove existing reminder tag regex
      let updatedLine = rawLine.replace(/\s*\[r:[^\]]+\]\s*/g, ' ').trim(); // Clean existing
      if (newReminder !== 'none') {
          updatedLine = `${updatedLine} [r:${newReminder}]`;
      }
      handleLineUpdate(day, index, updatedLine);
  };

  const startEditing = (day: ScheduleDayKey, index: number, currentLine: string) => {
      const { timeRange, description, reminder } = parseScheduleLine(currentLine);
      setEditValues({ timeRange, description, reminder });
      setEditingItem({ day, index });
  };

  const saveEdit = () => {
      if (!editingItem) return;
      // Sanitize description to remove newlines and extra spaces
      const sanitizedDescription = editValues.description.replace(/[\r\n]+/g, ' ').trim();
      const newLine = buildScheduleLine(editValues.timeRange, sanitizedDescription, editValues.reminder);
      handleLineUpdate(editingItem.day, editingItem.index, newLine);
      setEditingItem(null);
  };

  const deleteItem = () => {
      if (!editingItem) return;
      if (window.confirm('Are you sure you want to delete this item?')) {
        handleLineUpdate(editingItem.day, editingItem.index, '');
        setEditingItem(null);
      }
  };

  const cancelEdit = () => {
      setEditingItem(null);
  };

  // Color Mapping Logic
  const handleAddColorRule = () => {
      if (!newColorRule.keyword.trim()) return;
      const currentMappings = content.colorMappings || [];
      const newMappings = [...currentMappings, { keyword: newColorRule.keyword.trim(), color: newColorRule.color }];
      onChange({ ...content, colorMappings: newMappings });
      setNewColorRule({ keyword: '', color: 'blue' });
  };

  const handleRemoveColorRule = (index: number) => {
      const currentMappings = content.colorMappings || [];
      const newMappings = currentMappings.filter((_, i) => i !== index);
      onChange({ ...content, colorMappings: newMappings });
  };

  const getEntryStyles = (description: string) => {
      const mappings = content.colorMappings || [];
      
      const match = mappings.find(m => {
          if (!m.keyword) return false;
          try {
             const escaped = m.keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
             // Match whole word, case insensitive
             return new RegExp(`\\b${escaped}\\b`, 'i').test(description);
          } catch {
             return description.toLowerCase().includes(m.keyword.toLowerCase());
          }
      });
      
      if (match && COLOR_PALETTE[match.color]) {
          return COLOR_PALETTE[match.color];
      }
      return COLOR_PALETTE.indigo; // Default
  };

  const days: ScheduleDayKey[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const hasContent = days.some(day => content[day]?.trim());

  return (
    <div className="flex flex-col h-full relative">
        <div className="flex justify-end mb-2 gap-2">
            {isVisualMode && (
                <button
                    onClick={() => setShowColorSettings(!showColorSettings)}
                    className={`text-xs flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all border ${showColorSettings ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-700/50 hover:bg-slate-600 text-slate-300 border-slate-600/50'}`}
                    title="Color Settings"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" /></svg>
                    <span>Colors</span>
                </button>
            )}
             <button 
              onClick={() => {
                  setIsVisualMode(!isVisualMode);
                  setEditingItem(null);
                  setShowColorSettings(false);
              }}
              className="text-xs flex items-center gap-1.5 bg-slate-700/50 hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-full transition-all border border-slate-600/50"
              title={isVisualMode ? "Switch to Edit Mode" : "Switch to Visual Mode"}
            >
              {isVisualMode ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  <span>Edit</span>
                </>
              ) : (
                 <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  <span>View</span>
                </>
              )}
            </button>
        </div>

      {showColorSettings && isVisualMode && (
          <div className="mb-4 bg-slate-800 rounded-lg p-3 border border-slate-700 animate-fade-in shadow-xl relative z-10">
              <h5 className="text-xs font-bold text-slate-300 uppercase tracking-wide mb-2">Color Coding Rules</h5>
              
              <div className="space-y-2 mb-3 max-h-40 overflow-y-auto custom-scrollbar">
                  {(content.colorMappings || []).length === 0 && (
                      <p className="text-xs text-slate-500 italic">No rules defined. Add a keyword to color-code your schedule.</p>
                  )}
                  {(content.colorMappings || []).map((rule, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-slate-700/50 p-1.5 rounded text-xs border border-slate-600">
                          <div className="flex items-center gap-2 overflow-hidden">
                              <div className={`w-3 h-3 rounded-full ${COLOR_PALETTE[rule.color]?.bg.replace('hover:bg', '').split(' ')[0] || 'bg-gray-500'} border border-white/10`}></div>
                              <span className="text-slate-300 truncate">Contains "<span className="text-white font-medium">{rule.keyword}</span>"</span>
                          </div>
                          <button onClick={() => handleRemoveColorRule(idx)} className="text-slate-500 hover:text-red-400 p-1">
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                      </div>
                  ))}
              </div>

              <div className="flex gap-2 items-center pt-2 border-t border-slate-700">
                  <input 
                      type="text" 
                      placeholder="Keyword (e.g. Class)" 
                      className="flex-grow bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                      value={newColorRule.keyword}
                      onChange={(e) => setNewColorRule({...newColorRule, keyword: e.target.value})}
                      onKeyPress={(e) => e.key === 'Enter' && handleAddColorRule()}
                  />
                  <select 
                      className="w-24 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                      value={newColorRule.color}
                      onChange={(e) => setNewColorRule({...newColorRule, color: e.target.value})}
                  >
                      {Object.entries(COLOR_PALETTE).filter(([k]) => k !== 'indigo').map(([key, val]) => (
                          <option key={key} value={key}>{val.name}</option>
                      ))}
                  </select>
                  <button 
                      onClick={handleAddColorRule}
                      disabled={!newColorRule.keyword.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1 rounded text-xs transition-colors disabled:opacity-50"
                  >
                      Add
                  </button>
              </div>
          </div>
      )}

      {isVisualMode ? (
         <div className="space-y-6 pb-2">
            {!hasContent && (
                <div className="text-slate-500 text-center py-8 italic text-sm">
                    No schedule entries found.<br/>Switch to Edit mode to add your schedule.
                </div>
            )}
            {days.map(day => {
                const dayContent = content[day] || '';
                // Use raw split to preserve index matching
                const lines = dayContent.split('\n');
                
                if (!dayContent.trim()) return null;

                return (
                    <div key={day} className="animate-fade-in">
                        <h4 className="text-blue-400/90 text-xs font-bold uppercase tracking-widest mb-2 pl-1 border-l-2 border-transparent">{day}</h4>
                        <div className="space-y-2">
                            {lines.map((rawLine, idx) => {
                                if (!rawLine.trim()) return null;

                                const isEditing = editingItem?.day === day && editingItem?.index === idx;

                                if (isEditing) {
                                    return (
                                        <div key={idx} className="bg-slate-800/80 border border-indigo-500 rounded-md p-3 space-y-3 animate-fade-in shadow-lg">
                                            <div className="flex gap-2">
                                                 <input 
                                                    type="text"
                                                    value={editValues.timeRange}
                                                    onChange={(e) => setEditValues({...editValues, timeRange: e.target.value})}
                                                    placeholder="Time (e.g. 9:00 AM)"
                                                    autoFocus
                                                    className="w-1/3 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            saveEdit();
                                                        }
                                                    }}
                                                 />
                                                 <select
                                                    value={editValues.reminder}
                                                    onChange={(e) => setEditValues({...editValues, reminder: e.target.value})}
                                                    className="w-2/3 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-300 focus:border-blue-500 focus:outline-none"
                                                 >
                                                    {REMINDER_OPTIONS.map(opt => (
                                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                    ))}
                                                 </select>
                                            </div>
                                            <textarea
                                                value={editValues.description}
                                                onChange={(e) => setEditValues({...editValues, description: e.target.value})}
                                                placeholder="Event description..."
                                                rows={2}
                                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none resize-none"
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                        e.preventDefault();
                                                        saveEdit();
                                                    }
                                                }}
                                            />
                                            <div className="flex justify-end gap-2 items-center">
                                                <button 
                                                    onClick={deleteItem}
                                                    className="mr-auto px-2 py-1 rounded text-xs text-red-400 hover:text-red-300 hover:bg-red-900/20 transition-colors"
                                                    title="Delete entry"
                                                >
                                                    Delete
                                                </button>
                                                <button 
                                                    onClick={cancelEdit}
                                                    className="px-2 py-1 rounded text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
                                                >
                                                    Cancel
                                                </button>
                                                <button 
                                                    onClick={saveEdit}
                                                    className="px-3 py-1 rounded text-xs bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
                                                >
                                                    Save
                                                </button>
                                            </div>
                                        </div>
                                    );
                                }

                                const { timeRange, description, reminder } = parseScheduleLine(rawLine);
                                const styles = getEntryStyles(description);
                                
                                return (
                                    <div 
                                        key={idx} 
                                        onClick={() => startEditing(day, idx, rawLine)}
                                        className={`${styles.bg} border-l-[3px] ${styles.border} rounded-r-md p-2.5 flex flex-col gap-1 transition-colors group relative cursor-pointer hover:shadow-md hover:brightness-110`}
                                        title="Click to edit"
                                    >
                                        <div className="flex justify-between items-start gap-2">
                                            <span className={`${styles.text} font-medium text-sm leading-tight`}>{description}</span>
                                            <div className="flex items-center gap-2 shrink-0">
                                                {timeRange && (
                                                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border whitespace-nowrap ${styles.tag}`}>
                                                        {timeRange}
                                                    </span>
                                                )}
                                                
                                                {/* Reminder Control */}
                                                <div 
                                                    className="relative group/bell" 
                                                    onClick={(e) => e.stopPropagation()}
                                                    title={`Reminder: ${REMINDER_OPTIONS.find(o => o.value === reminder)?.label || reminder}`}
                                                >
                                                    <div className={`p-1 rounded-full transition-colors cursor-pointer ${reminder !== 'none' ? 'text-yellow-400 bg-yellow-400/10' : 'text-slate-500 hover:text-slate-300'}`}>
                                                        {reminder !== 'none' ? (
                                                             <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" /></svg>
                                                        ) : (
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                                                        )}
                                                    </div>
                                                    <select
                                                        value={reminder}
                                                        onChange={(e) => updateReminder(day, idx, rawLine, e.target.value)}
                                                        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                                                        aria-label="Set reminder"
                                                    >
                                                        {REMINDER_OPTIONS.map(opt => (
                                                            <option key={opt.value} value={opt.value}>
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )
            })}
         </div>
      ) : (
        <div className="space-y-3">
          {days.map(day => <DayInput key={day} day={day} value={content[day]} handleChange={handleChange} />)}
        </div>
      )}
    </div>
  );
};

export default ScheduleWidgetEditor;
