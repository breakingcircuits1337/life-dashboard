
import React, { useEffect } from 'react';
import type { AppointmentWidgetContent } from '../types';

interface InputFieldProps {
  label: string;
  id: keyof AppointmentWidgetContent;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  placeholder?: string;
  min?: string;
}

const InputField: React.FC<InputFieldProps> = ({ label, id, value, onChange, type = 'text', placeholder = '', min }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-slate-400 mb-1">{label}</label>
    <input
      type={type}
      id={id}
      name={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      min={min}
      className="w-full bg-slate-900/50 border border-slate-700 rounded-md px-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
    />
  </div>
);

interface AppointmentWidgetEditorProps {
  content: AppointmentWidgetContent;
  onChange: (newContent: AppointmentWidgetContent) => void;
}

const AppointmentWidgetEditor: React.FC<AppointmentWidgetEditorProps> = ({ content, onChange }) => {
  
  // Ensure recurrenceEndType is set if missing (migration)
  useEffect(() => {
    if (content.recurrence !== 'none' && !content.recurrenceEndType) {
        onChange({
            ...content,
            recurrenceEndType: content.recurrenceEndDate ? 'date' : 'infinite'
        });
    }
  }, [content.recurrence, content.recurrenceEndType]);

  const handleChange = (field: keyof AppointmentWidgetContent, value: string | number) => {
    onChange({
      ...content,
      [field]: value,
    });
  };

  const handleEndTypeChange = (value: 'date' | 'count' | 'infinite') => {
    const updates: Partial<AppointmentWidgetContent> = { recurrenceEndType: value };
    
    // Set default reasonable count if switching to count for first time
    if (value === 'count' && !content.recurrenceCount) {
        updates.recurrenceCount = 5;
    }

    // Set default date if switching to date for first time
    if (value === 'date' && !content.recurrenceEndDate) {
         const startDate = content.date ? new Date(content.date) : new Date();
         const endDate = new Date(startDate);
         endDate.setMonth(endDate.getMonth() + 1);
         updates.recurrenceEndDate = endDate.toISOString().split('T')[0];
    }

    onChange({ ...content, ...updates });
  }

  const handleRecurrenceChange = (value: AppointmentWidgetContent['recurrence']) => {
      const updates: Partial<AppointmentWidgetContent> = { recurrence: value };
      
      if (value !== 'none') {
          // Set sensible defaults if they are missing, so switching between end types feels smooth
          if (!content.recurrenceEndType) {
              updates.recurrenceEndType = 'infinite';
          }
          
          if (!content.recurrenceCount) {
               updates.recurrenceCount = 5;
          }
  
          if (!content.recurrenceEndDate) {
               const startDate = content.date ? new Date(content.date) : new Date();
               // Default to 1 month later
               const endDate = new Date(startDate);
               endDate.setMonth(endDate.getMonth() + 1);
               updates.recurrenceEndDate = endDate.toISOString().split('T')[0];
          }
      }
      onChange({ ...content, ...updates });
  };

  const getRecurrenceText = () => {
    if (content.recurrence === 'none') return null;
    
    let endText = '';
    if (content.recurrenceEndType === 'date' && content.recurrenceEndDate) {
        const endDate = new Date(content.recurrenceEndDate);
        if (!isNaN(endDate.getTime())) {
            endText = `until ${endDate.toLocaleDateString(undefined, { dateStyle: 'long' })}`;
        } else {
            endText = 'until specified date';
        }
    } else if (content.recurrenceEndType === 'count') {
        endText = `for ${content.recurrenceCount || 1} occurrences`;
    } else {
        endText = 'indefinitely';
    }

    return `Repeats ${content.recurrence} ${endText}.`;
  };

  return (
    <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
            <InputField label="Date" id="date" type="date" value={content.date} onChange={(e) => handleChange('date', e.target.value)} />
            <InputField 
                label="Time" 
                id="time" 
                type="text" 
                value={content.time} 
                onChange={(e) => handleChange('time', e.target.value)} 
                placeholder="e.g., 9:00 AM - 11:00 AM"
            />
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <InputField label="Person / Contact" id="person" value={content.person} onChange={(e) => handleChange('person', e.target.value)} placeholder="e.g., Dr. Smith"/>
            <div>
                <label htmlFor="reminder" className="block text-sm font-medium text-slate-400 mb-1">Reminder</label>
                <select
                    id="reminder"
                    name="reminder"
                    value={content.reminder || 'none'}
                    onChange={(e) => handleChange('reminder', e.target.value)}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-md px-3 py-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                >
                    <option value="none" className="bg-slate-800">No reminder</option>
                    <option value="at_time" className="bg-slate-800">At time of event</option>
                    <option value="5m" className="bg-slate-800">5 minutes before</option>
                    <option value="10m" className="bg-slate-800">10 minutes before</option>
                    <option value="15m" className="bg-slate-800">15 minutes before</option>
                    <option value="30m" className="bg-slate-800">30 minutes before</option>
                    <option value="1h" className="bg-slate-800">1 hour before</option>
                    <option value="2h" className="bg-slate-800">2 hours before</option>
                    <option value="1d" className="bg-slate-800">1 day before</option>
                </select>
            </div>
        </div>

        <InputField label="Location" id="location" value={content.location} onChange={(e) => handleChange('location', e.target.value)} placeholder="e.g., City Clinic"/>
        <InputField label="Description / Reason" id="description" value={content.description} onChange={(e) => handleChange('description', e.target.value)} placeholder="e.g., Annual Check-up"/>
        
        <div className="pt-4 border-t border-slate-700/50">
          <label className="block text-sm font-medium text-slate-400 mb-3">Recurrence Settings</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
                <label htmlFor="recurrence" className="block text-xs text-slate-500 mb-1">Frequency</label>
                <select
                    id="recurrence"
                    name="recurrence"
                    value={content.recurrence || 'none'}
                    onChange={(e) => handleRecurrenceChange(e.target.value as AppointmentWidgetContent['recurrence'])}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-md px-3 py-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                >
                    <option value="none">One-time event</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="bi-weekly">Bi-Weekly (Every 2 weeks)</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                </select>
            </div>
            
            {content.recurrence !== 'none' && (
              <div className="animate-fade-in space-y-2">
                <div>
                    <label htmlFor="endType" className="block text-xs text-slate-500 mb-1">Ends</label>
                    <select
                        id="endType"
                        value={content.recurrenceEndType || 'infinite'}
                        onChange={(e) => handleEndTypeChange(e.target.value as any)}
                        className="w-full bg-slate-900/50 border border-slate-700 rounded-md px-3 py-1.5 text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                    >
                        <option value="infinite">Never</option>
                        <option value="date">On Date</option>
                        <option value="count">After Occurrences</option>
                    </select>
                </div>

                {content.recurrenceEndType === 'date' && (
                     <input
                        type="date"
                        id="recurrenceEndDate"
                        value={content.recurrenceEndDate || ''}
                        min={content.date}
                        onChange={(e) => handleChange('recurrenceEndDate', e.target.value)}
                        className="w-full bg-slate-900/50 border border-slate-700 rounded-md px-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm animate-fade-in"
                    />
                )}
                
                {content.recurrenceEndType === 'count' && (
                     <div className="flex items-center gap-2 animate-fade-in">
                        <input
                            type="number"
                            id="recurrenceCount"
                            value={content.recurrenceCount || ''}
                            min="2"
                            max="365"
                            onChange={(e) => handleChange('recurrenceCount', parseInt(e.target.value))}
                            className="w-full bg-slate-900/50 border border-slate-700 rounded-md px-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm"
                        />
                        <span className="text-xs text-slate-500 whitespace-nowrap">times</span>
                     </div>
                )}
              </div>
            )}
          </div>
           {content.recurrence !== 'none' && (
             <div className="mt-3 p-2 bg-slate-700/30 rounded border border-slate-700/50">
                <p className="text-xs text-slate-400 flex items-center">
                   <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                   </svg>
                   {getRecurrenceText()}
                </p>
             </div>
          )}
        </div>
        <style>{`
          .animate-fade-in {
            animation: fadeIn 0.3s ease-in-out;
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(-5px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}</style>
    </div>
  );
};

export default AppointmentWidgetEditor;
