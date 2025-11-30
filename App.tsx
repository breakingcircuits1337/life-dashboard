
import React, { useState, useEffect, useMemo } from 'react';
import type { TabData, WidgetData, AppointmentWidgetContent, ScheduleWidgetContent } from './types';
import Widget from './components/Widget';
import DashboardView from './components/DashboardView';
import { DEFAULT_DASHBOARD_DATA } from './constants';
import AddWidgetModal from './components/AddWidgetModal';

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const App: React.FC = () => {
  const [data, setData] = useState<TabData[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>('');
  const [isInitialized, setIsInitialized] = useState<boolean>(false);
  const [isAddWidgetModalOpen, setIsAddWidgetModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  useEffect(() => {
    try {
      const savedData = localStorage.getItem('lifeDashboardData');
      if (savedData) {
        const parsedData = JSON.parse(savedData);
        // Merge saved widgets with default structure to restore icons
        const mergedData = DEFAULT_DASHBOARD_DATA.map(defaultTab => {
          const savedTab = parsedData.find((t: any) => t.id === defaultTab.id);
          if (savedTab) {
            return {
              ...defaultTab,
              widgets: savedTab.widgets
            };
          }
          return defaultTab;
        });
        setData(mergedData);
      } else {
        setData(DEFAULT_DASHBOARD_DATA);
      }
      const savedTab = localStorage.getItem('lifeDashboardActiveTab');
      if (savedTab) {
        setActiveTabId(savedTab);
      } else {
        setActiveTabId('dashboard');
      }
    } catch (error) {
      console.error("Failed to load data from localStorage", error);
      setData(DEFAULT_DASHBOARD_DATA);
      setActiveTabId('dashboard');
    }
    setIsInitialized(true);
  }, []);

  useEffect(() => {
    if (isInitialized) {
      setSaveStatus('saving');
      const timer = setTimeout(() => {
        try {
          // Create a version of data without icons to save to avoid serialization issues
          const dataToSave = data.map(({ icon, ...rest }) => rest);
          localStorage.setItem('lifeDashboardData', JSON.stringify(dataToSave));
          localStorage.setItem('lifeDashboardActiveTab', activeTabId);
          setSaveStatus('saved');
          setTimeout(() => setSaveStatus('idle'), 2000);
        } catch (error) {
          console.error("Failed to save data to localStorage", error);
          setSaveStatus('error');
        }
      }, 500); // Debounce saving slightly and make status visible
      return () => clearTimeout(timer);
    }
  }, [data, activeTabId, isInitialized]);

  const handleWidgetChange = (tabId: string, widgetId: string, newContent: WidgetData['content']) => {
    setData(prevData =>
      prevData.map(tab =>
        tab.id === tabId
          ? {
            ...tab,
            widgets: tab.widgets.map(widget => {
              if (widget.id !== widgetId) {
                return widget;
              }

              if (widget.type === 'generic' && typeof newContent === 'string') {
                return { ...widget, content: newContent };
              }

              if (widget.type === 'appointment' && typeof newContent === 'object' && newContent !== null && 'date' in newContent) {
                return { ...widget, content: newContent as AppointmentWidgetContent };
              }

              if (widget.type === 'schedule' && typeof newContent === 'object' && newContent !== null && 'monday' in newContent) {
                return { ...widget, content: newContent as ScheduleWidgetContent };
              }

              return widget;
            }),
          }
          : tab
      )
    );
  };

  const handleAddNewWidget = (tabId: string, title: string, type: 'generic' | 'appointment') => {
    if (!tabId || !title.trim()) return;

    let newWidget: WidgetData;
    const baseWidget = {
      id: `${tabId}_${type}_${Date.now()}`,
      title: title.trim(),
      colSpan: 1,
      rowSpan: 1,
    };

    if (type === 'appointment') {
      newWidget = {
        ...baseWidget,
        type: 'appointment',
        content: { date: '', time: '', person: '', location: '', description: '', recurrence: 'none' },
      };
    } else {
      newWidget = {
        ...baseWidget,
        type: 'generic',
        content: '',
      };
    }

    setData(prevData =>
      prevData.map(tab =>
        tab.id === tabId
          ? {
            ...tab,
            widgets: [...tab.widgets, newWidget],
          }
          : tab
      )
    );
  };

  const handleRemoveWidget = (tabId: string, widgetId: string) => {
    setData(prevData =>
      prevData.map(tab =>
        tab.id === tabId
          ? {
            ...tab,
            widgets: tab.widgets.filter(widget => widget.id !== widgetId),
          }
          : tab
      )
    );
  };

  const handleWidgetResize = (tabId: string, widgetId: string, newSize: { colSpan: number; rowSpan: number }) => {
    setData(prevData =>
      prevData.map(tab =>
        tab.id === tabId
          ? {
            ...tab,
            widgets: tab.widgets.map(widget =>
              widget.id === widgetId
                ? { ...widget, colSpan: newSize.colSpan, rowSpan: newSize.rowSpan }
                : widget
            ),
          }
          : tab
      )
    );
  };

  const handleExportData = () => {
    try {
      const dataStr = JSON.stringify(data, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `life-dashboard-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export data", error);
      alert("An error occurred while exporting your data.");
    }
  };

  const handleImportData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!window.confirm("Are you sure you want to import this file? This will overwrite all your current data.")) {
      event.target.value = ''; // Reset file input
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result;
        if (typeof text !== 'string') throw new Error("File could not be read.");

        const importedData = JSON.parse(text);

        if (!Array.isArray(importedData) || !importedData.every(tab => 'id' in tab && 'name' in tab && 'widgets' in tab)) {
          throw new Error("Invalid data format. The file does not appear to be a valid dashboard backup.");
        }

        setData(importedData as TabData[]);
        setActiveTabId(importedData[0]?.id || 'dashboard');
        alert("Data imported successfully!");
      } catch (error) {
        console.error("Failed to import data", error);
        alert(`Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      } finally {
        event.target.value = '';
      }
    };
    reader.onerror = () => {
      alert("Error reading file.");
      event.target.value = '';
    }
    reader.readAsText(file);
  };

  const activeTabData = useMemo(() => data.find(tab => tab.id === activeTabId), [data, activeTabId]);

  const saveStatusIndicator = useMemo(() => {
    if (saveStatus === 'idle' || !isInitialized) return null;

    let content;
    let className = "flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium transition-all duration-300 animate-fade-in-fast border shadow-sm backdrop-blur-sm";

    if (saveStatus === 'saving') {
      className += " bg-blue-900/20 text-blue-200 border-blue-500/20";
      content = (
        <>
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
          </span>
          <span>Saving...</span>
        </>
      );
    } else if (saveStatus === 'saved') {
      className += " bg-emerald-900/20 text-emerald-200 border-emerald-500/20";
      content = (
        <>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          <span>Saved</span>
        </>
      );
    } else if (saveStatus === 'error') {
      className += " bg-red-900/20 text-red-200 border-red-500/20";
      content = (
        <>
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span>Error</span>
        </>
      );
    }

    return (
      <div className={className}>
        {content}
      </div>
    );
  }, [saveStatus, isInitialized]);

  return (
    <>
      <div
        className="fixed inset-0 -z-10 h-full w-full bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('https://picsum.photos/seed/space/1920/1080')" }}
      >
        <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm"></div>
      </div>

      <div className="min-h-screen text-white flex flex-col md:flex-row">
        <header className="md:hidden p-4 bg-slate-900/50 backdrop-blur-md border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-slate-100">Life Dashboard</h1>
            {saveStatusIndicator}
          </div>
        </header>
        <aside className="w-full md:w-64 bg-slate-900/60 backdrop-blur-md border-r border-slate-800 flex-shrink-0 flex flex-col">
          <div className="p-4 border-b border-slate-800 hidden md:block">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-slate-100">Life Dashboard</h1>
              </div>
              {saveStatusIndicator && <div className="self-start">{saveStatusIndicator}</div>}
            </div>
            <p className="text-sm text-slate-400 mt-2">Your personal command center.</p>
          </div>
          <nav className="p-2 flex-grow">
            <ul className="flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible">
              {data.map(tab => (
                <li key={tab.id}>
                  <button
                    onClick={() => setActiveTabId(tab.id)}
                    className={`w-full flex items-center p-3 my-1 rounded-md text-left text-sm font-medium transition-colors duration-200 ${activeTabId === tab.id
                        ? 'bg-blue-600/30 text-white'
                        : 'text-slate-300 hover:bg-slate-700/50 hover:text-white'
                      }`}
                  >
                    {tab.icon}
                    <span className="whitespace-nowrap">{tab.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="p-2 border-t border-slate-800">
            <button
              onClick={handleExportData}
              aria-label="Export data to a file"
              className="w-full flex items-center p-3 my-1 rounded-md text-left text-sm font-medium text-slate-300 hover:bg-slate-700/50 hover:text-white transition-colors duration-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 mr-3 shrink-0" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              <span>Export Data</span>
            </button>
            <label
              className="w-full flex items-center p-3 my-1 rounded-md text-left text-sm font-medium text-slate-300 hover:bg-slate-700/50 hover:text-white transition-colors duration-200 cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 mr-3 shrink-0" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
              </svg>
              <span>Import Data</span>
              <input type="file" accept=".json,application/json" className="hidden" onChange={handleImportData} />
            </label>
          </div>
        </aside>

        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          {activeTabId === 'dashboard' ? (
            <DashboardView data={data} setActiveTab={setActiveTabId} />
          ) : activeTabData ? (
            <div className="animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-4">
                <h2 className="text-4xl font-bold text-slate-100">{activeTabData.name}</h2>
                <button
                  onClick={() => setIsAddWidgetModalOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg flex items-center justify-center transition-colors duration-200 shadow-md hover:shadow-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 mr-2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  Add Widget
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 grid-auto-rows-[minmax(260px,_auto)]">
                {activeTabData.widgets.map(widget => (
                  <div
                    key={widget.id}
                    style={{
                      gridColumn: `span ${widget.colSpan || 1}`,
                      gridRow: `span ${widget.rowSpan || 1}`,
                    }}
                    className="min-h-0"
                  >
                    <Widget
                      widget={widget}
                      onChange={(newContent) => handleWidgetChange(activeTabData.id, widget.id, newContent)}
                      onRemove={() => handleRemoveWidget(activeTabData.id, widget.id)}
                      onResize={(newSize) => handleWidgetResize(activeTabData.id, widget.id, newSize)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            !isInitialized ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-slate-400">Loading Dashboard...</p>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <p className="text-slate-400">Select a tab to get started.</p>
              </div>
            )
          )}
        </main>
      </div>

      <AddWidgetModal
        isOpen={isAddWidgetModalOpen}
        onClose={() => setIsAddWidgetModalOpen(false)}
        onSave={(title, type) => {
          if (activeTabId) {
            handleAddNewWidget(activeTabId, title, type);
          }
          setIsAddWidgetModalOpen(false);
        }}
      />

      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.5s ease-out forwards;
        }
        @keyframes fade-in-fast {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in-fast {
          animation: fade-in-fast 0.3s ease-out forwards;
        }
      `}</style>
    </>
  );
};

export default App;
