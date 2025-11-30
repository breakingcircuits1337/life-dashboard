
import React, { useMemo, useState } from 'react';
import type { TabData, CalendarEvent, WidgetData, ScheduleWidgetContent } from '../types';
import Clock from './Clock';
import Calendar from './Calendar';

const EVENT_COLORS: Record<string, string> = {
    indigo: 'border-slate-600', // Default uses existing style
    blue: 'border-blue-500 bg-blue-500/10',
    green: 'border-green-500 bg-green-500/10',
    red: 'border-red-500 bg-red-500/10',
    purple: 'border-purple-500 bg-purple-500/10',
    orange: 'border-orange-500 bg-orange-500/10',
    pink: 'border-pink-500 bg-pink-500/10',
    teal: 'border-teal-500 bg-teal-500/10',
    yellow: 'border-yellow-500 bg-yellow-500/10',
};

const parseTimeRange = (text: string, baseDate: Date): { startTime: Date | null, endTime: Date | null, description: string, reminder?: string } => {
    // Extract reminder tag [r:value] first
    let reminder: string | undefined;
    const reminderMatch = text.match(/\[r:([^\]]+)\]/);
    if (reminderMatch) {
        reminder = reminderMatch[1];
        text = text.replace(reminderMatch[0], '');
    }

    let description = text;
    let startTime: Date | null = null;
    let endTime: Date | null = null;
    
    // Regex for a strict time token: Matches "9:00", "9:00am", "9am", "14:00"
    // Does NOT match bare numbers like "9" to avoid false positives in "Room 9"
    const timePt = String.raw`\b(?:\d{1,2}:\d{2}(?:\s*[aApP][mM])?|\d{1,2}\s*[aApP][mM])\b`;
    
    // Helper to parse a single time string into a Date object
    const parseTimeString = (tStr: string, refDate: Date): Date => {
        // Regex to extract parts: H, M, AM/PM
        const parts = tStr.match(/(\d{1,2})(?::(\d{2}))?(?:\s*([aApP][mM]))?/);
        if (!parts) return refDate;
        
        let hour = parseInt(parts[1], 10);
        const minute = parts[2] ? parseInt(parts[2], 10) : 0;
        const ampm = parts[3];
        
        if (ampm) {
            if (ampm.toLowerCase() === 'pm' && hour < 12) hour += 12;
            if (ampm.toLowerCase() === 'am' && hour === 12) hour = 0;
        }
        
        const d = new Date(refDate);
        d.setHours(hour, minute, 0, 0);
        return d;
    };

    // Strategy 1: Explicit Range (e.g., "9:00 - 10:00", "9am to 5pm")
    // Both sides must be strict time tokens
    const explicitRangeRegex = new RegExp(String.raw`(${timePt})\s*(?:-|–|to)\s*(${timePt})`, 'i');
    let match = description.match(explicitRangeRegex);

    if (match) {
        startTime = parseTimeString(match[1], baseDate);
        endTime = parseTimeString(match[2], baseDate);
        description = description.replace(match[0], '');
    } else {
        // Strategy 2: Suffix Range (e.g., "9-10am", "11-1pm")
        // Start is a bare number, End is a strict time token
        const suffixRangeRegex = new RegExp(String.raw`\b(\d{1,2})\s*(?:-|–)\s*(${timePt})`, 'i');
        match = description.match(suffixRangeRegex);
        
        if (match) {
            // End time is straightforward
            endTime = parseTimeString(match[2], baseDate);
            
            // Start time logic: infer AM/PM from End Time context
            const startHourRaw = parseInt(match[1], 10);
            
            // Extract details from end time string to help inference
            const endParts = match[2].match(/(\d{1,2})(?::(\d{2}))?(?:\s*([aApP][mM]))?/);
            const endAmpm = endParts?.[3];
            
            let startAmpm = endAmpm; // Default to same suffix
            
            if (endAmpm) {
                // Heuristic: If we parsed "11-1pm", start is 11, end is 1(13). 
                // If we assume start is 11pm, it's > 1pm. 
                // If start (with end's suffix) would be AFTER end, we likely need to flip AM/PM (shift back 12h).
                
                // Construct tentative start using end's suffix
                const tentativeStartStr = `${startHourRaw} ${endAmpm}`;
                const tentativeStart = parseTimeString(tentativeStartStr, baseDate);
                
                // If tentative start is significantly after end time (e.g. > 12 hours? or just > end?), 
                // it implies a crossing of noon/midnight or a shorthand usage (11-1pm -> 11am-1pm).
                // Simple check: If tentative start > end time, try flipping meridian.
                if (tentativeStart.getTime() > endTime.getTime()) {
                     // Check if flipping makes sense. 
                     // 11pm (23:00) > 1pm (13:00). Flip to 11am (11:00). 11:00 < 13:00. Yes.
                     // 9pm (21:00) > 5pm (17:00). Flip to 9am (9:00). Yes.
                     
                     // Toggle AM/PM
                     startAmpm = endAmpm.toLowerCase() === 'pm' ? 'am' : 'pm';
                }
            }

            const constructedStartStr = `${startHourRaw} ${startAmpm || ''}`;
            startTime = parseTimeString(constructedStartStr, baseDate);
            
            description = description.replace(match[0], '');
        } else {
             // Strategy 3: Single Strict Time (e.g., "Meeting at 3pm")
             const singleTimeRegex = new RegExp(String.raw`(${timePt})`, 'i');
             match = description.match(singleTimeRegex);
             if (match) {
                 startTime = parseTimeString(match[1], baseDate);
                 description = description.replace(match[0], '');
             }
        }
    }

    // Cleanup description
    // Remove leading/trailing separators or commas
    description = description.replace(/^\s*[-–,]\s*/, '').replace(/\s*[-–,]\s*$/, '').trim();
    // Remove "at" if it was preceding the time (e.g. "Meeting at 9am" -> "Meeting")
    description = description.replace(/\s+at\s*$/i, '').trim(); 
    description = description.replace(/\s+/g, ' ');

    return { startTime, endTime, description: description || text.trim(), reminder };
};

const parseEventsFromData = (data: TabData[]): CalendarEvent[] => {
  const events: CalendarEvent[] = [];

  data.forEach(tab => {
    tab.widgets.forEach(widget => {
      if (widget.type === 'appointment' && widget.content.date) {
        const parsedDate = new Date(`${widget.content.date}T00:00:00`);
        if (isNaN(parsedDate.getTime())) return;

        const createEventForDate = (date: Date): CalendarEvent => {
          let startTime: Date | null = null;
          let endTime: Date | null = null;
          
          if (widget.content.time) {
              const { startTime: st, endTime: et } = parseTimeRange(widget.content.time, date);
              startTime = st;
              endTime = et;
          }

          let description = widget.content.description || widget.title;
          if (widget.content.person) description += ` w/ ${widget.content.person}`;
          if (widget.content.location) description += ` at ${widget.content.location}`;

          return {
            date: date,
            startTime,
            endTime,
            title: widget.title,
            description,
            tabId: tab.id,
            reminder: widget.content.reminder,
            color: 'blue', // Default color for appointments
          };
        };
        
        // Add the primary event
        events.push(createEventForDate(parsedDate));

        // Handle recurrence
        const recurrence = widget.content.recurrence;
        if (recurrence && recurrence !== 'none') {
            const endType = widget.content.recurrenceEndType || (widget.content.recurrenceEndDate ? 'date' : 'infinite');
            
            // Determine cutoff logic
            let cutoffDate: Date | null = null;
            let maxCount: number | null = null;

            if (endType === 'date') {
                 cutoffDate = widget.content.recurrenceEndDate 
                  ? new Date(`${widget.content.recurrenceEndDate}T23:59:59`) 
                  : null;
            } else if (endType === 'count') {
                maxCount = widget.content.recurrenceCount || 1;
            }
            
            // Safety fallback for infinite or missing date (View horizon ~2 years)
            const safetyHorizon = new Date();
            safetyHorizon.setFullYear(safetyHorizon.getFullYear() + 2); 

            if (endType === 'infinite' || (endType === 'date' && !cutoffDate)) {
                 cutoffDate = safetyHorizon;
            }

            let i = 1; // Start from next occurrence
            const MAX_ITERATIONS = 732; // Safety break (approx 2 years daily)

            while (i < MAX_ITERATIONS) {
                // If count based, check if we reached limit. 
                // We assume recurrenceCount includes the original event.
                if (maxCount !== null && (i + 1) > maxCount) break;

                let nextDate: Date;

                // Create date based on recurrence type
                if (recurrence === 'daily') {
                    nextDate = new Date(parsedDate);
                    nextDate.setDate(parsedDate.getDate() + i);
                } else if (recurrence === 'weekly') {
                    nextDate = new Date(parsedDate);
                    nextDate.setDate(parsedDate.getDate() + (i * 7));
                } else if (recurrence === 'bi-weekly') {
                    nextDate = new Date(parsedDate);
                    nextDate.setDate(parsedDate.getDate() + (i * 14));
                } else if (recurrence === 'monthly') {
                    nextDate = new Date(parsedDate.getFullYear(), parsedDate.getMonth() + i, parsedDate.getDate());
                    // Check for invalid month rollover (e.g. Jan 31 -> Feb 28/29)
                    // If month isn't what we expect, it means day didn't exist and Date() rolled over to next month
                    const expectedMonth = (parsedDate.getMonth() + i) % 12;
                    if (nextDate.getMonth() !== expectedMonth && nextDate.getMonth() !== (expectedMonth + 12) % 12) {
                        // Skip months where the day doesn't exist to be safe/strict
                        i++;
                        continue; 
                    }
                } else if (recurrence === 'yearly') {
                     nextDate = new Date(parsedDate.getFullYear() + i, parsedDate.getMonth(), parsedDate.getDate());
                } else {
                    break;
                }

                // Check date cutoff
                if (cutoffDate && nextDate > cutoffDate) break;
                // Check safety horizon
                if (nextDate > safetyHorizon) break;

                events.push(createEventForDate(nextDate));
                i++;
            }
        }
      }
    });
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dayKeyMap: (Exclude<keyof ScheduleWidgetContent, 'colorMappings'>)[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  data.forEach(tab => {
    tab.widgets.forEach(widget => {
      if (widget.type === 'schedule') {
        const scheduleContent = widget.content;
        const colorMappings = scheduleContent.colorMappings || [];
        
        // Generate events for the next 6 months
        for (let i = 0; i < 180; i++) {
          const currentDateInLoop = new Date(today);
          currentDateInLoop.setDate(today.getDate() + i);
          
          const dayOfWeekIndex = currentDateInLoop.getDay();
          const dayKey = dayKeyMap[dayOfWeekIndex];
          
          const scheduleForDay = scheduleContent[dayKey];
          if (scheduleForDay && scheduleForDay.trim() !== '') {
            // Split by newline to support multiple events per day
            const lines = scheduleForDay.split('\n');
            lines.forEach(line => {
                if (!line.trim()) return;
                
                const { startTime, endTime, description, reminder } = parseTimeRange(line.trim(), currentDateInLoop);
                
                // Determine color
                let eventColor = 'indigo';
                const match = colorMappings.find(m => {
                    if (!m.keyword) return false;
                    try {
                       const escaped = m.keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                       return new RegExp(`\\b${escaped}\\b`, 'i').test(description);
                    } catch {
                       return description.toLowerCase().includes(m.keyword.toLowerCase());
                    }
                });
                if (match) eventColor = match.color;

                events.push({
                  date: currentDateInLoop,
                  startTime,
                  endTime,
                  title: widget.title,
                  description: description || widget.title, // Fallback to widget title if no description text
                  tabId: tab.id,
                  reminder: reminder !== 'none' ? reminder : undefined,
                  color: eventColor,
                });
            });
          }
        }
      }
    });
  });


  return events;
};

interface DashboardViewProps {
  data: TabData[];
  setActiveTab: (tabId: string) => void;
}

const formatTime = (date: Date | null): string => {
    if (!date) return '';
    return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: true });
}

const DashboardView: React.FC<DashboardViewProps> = ({ data, setActiveTab }) => {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  
  const allEvents = useMemo(() => parseEventsFromData(data), [data]);
  
  const eventsForSelectedDay = useMemo(() => {
    return allEvents
      .filter(event => 
        event.date.getFullYear() === selectedDate.getFullYear() &&
        event.date.getMonth() === selectedDate.getMonth() &&
        event.date.getDate() === selectedDate.getDate()
      )
      .sort((a, b) => {
        if (!a.startTime) return -1; // All-day events first
        if (!b.startTime) return 1;
        return a.startTime.getTime() - b.startTime.getTime();
      });
  }, [allEvents, selectedDate]);

  return (
    <div className="animate-fade-in">
      <h2 className="text-4xl font-bold text-slate-100 mb-6">Dashboard</h2>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        <div className="lg:col-span-3">
          <Calendar events={allEvents} onDayClick={setSelectedDate} />
        </div>

        <div className="lg:col-span-2 flex flex-col gap-6">
          <Clock />
          <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700 rounded-lg shadow-lg p-6 flex-grow transition-all duration-300 hover:border-blue-500/50 hover:shadow-blue-500/10">
            <h3 className="text-lg font-semibold text-slate-200 border-b border-slate-700 pb-3 mb-3">
              Schedule for {selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </h3>
            <div className="space-y-1 max-h-64 overflow-y-auto pr-2">
              {eventsForSelectedDay.length > 0 ? (
                eventsForSelectedDay.map((event, index) => (
                  <div 
                    key={index} 
                    className={`flex items-start space-x-4 p-2 rounded-md cursor-pointer hover:bg-slate-700/80 transition-colors ${EVENT_COLORS[event.color || 'indigo'] && EVENT_COLORS[event.color || 'indigo'].includes('bg-') ? '' : ''}`} 
                    onClick={() => setActiveTab(event.tabId)}
                  >
                    <div className="w-24 text-right text-slate-400 font-mono text-sm shrink-0 pt-1">
                      {event.startTime ? formatTime(event.startTime) : 'All Day'}
                      {event.endTime && (
                        <>
                          <br />
                          <span className="text-xs opacity-70">to {formatTime(event.endTime)}</span>
                        </>
                      )}
                    </div>
                    <div className={`border-l-2 pl-4 flex-grow ${EVENT_COLORS[event.color || 'indigo'] || EVENT_COLORS.indigo}`}>
                      <div className="flex items-center justify-between">
                          <p className="font-semibold text-slate-200 mr-2">{event.description}</p>
                          {event.reminder && event.reminder !== 'none' && (
                             <span className="shrink-0 text-xs bg-yellow-500/20 text-yellow-200 px-1.5 py-0.5 rounded border border-yellow-500/30 flex items-center gap-1" title={`Reminder set: ${event.reminder}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" /></svg>
                             </span>
                          )}
                      </div>
                      <p className="text-xs text-slate-500">From: {data.find(t=>t.id === event.tabId)?.name} Tab</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-center h-24">
                    <p className="text-slate-400">No events scheduled for this day.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardView;
