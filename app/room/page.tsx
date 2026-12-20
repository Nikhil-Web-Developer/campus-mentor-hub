'use client';

import { useEffect, useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { VideoPanel } from '@/components/room/video-panel';
import { ChatPanel } from '@/components/room/chat-panel';
import { CodeEditor } from '@/components/room/code-editor';
import { FileExplorer } from '@/components/room/file-explorer';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { mentors } from '@/lib/data';
import type { ChatMessage, CodeFile } from '@/lib/types';

const sampleFiles: CodeFile[] = [
  {
    name: 'two_sum.ts',
    language: 'TypeScript',
    content: `// Two Sum — worked on together with Sarah Chen
function twoSum(nums: number[], target: number): number[] {
  const seen = new Map<number, number>();

  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (seen.has(complement)) {
      return [seen.get(complement)!, i];
    }
    seen.set(nums[i], i);
  }

  throw new Error("No solution");
}

console.log(twoSum([2, 7, 11, 15], 9)); // [0, 1]
console.log(twoSum([3, 2, 4], 6));      // [1, 2]`,
  },
  {
    name: 'binary_search.py',
    language: 'Python',
    content: `# Binary search review from last session
def binary_search(nums: list[int], target: int) -> int:
    lo, hi = 0, len(nums) - 1

    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1

    return -1

print(binary_search([1, 3, 5, 7, 9], 7))  # 3`,
  },
];

const initialMessages: ChatMessage[] = [
  {
    id: 'm1',
    author: 'Sarah Chen',
    role: 'mentor',
    text: 'Hey Alex! Ready to walk through the two-pointer pattern?',
    time: '3:58 PM',
  },
  {
    id: 'm2',
    author: 'Alex Rivera',
    role: 'student',
    text: 'Ready! I re-did the practice problems from last week.',
    time: '3:59 PM',
  },
  {
    id: 'm3',
    author: 'Sarah Chen',
    role: 'mentor',
    text: 'Perfect. Open two_sum.ts in the editor and I will watch you solve the first case live.',
    time: '4:00 PM',
  },
];

export default function MentorshipRoomPage() {
  const mentor = mentors[0]; // demo session with Sarah Chen
  const studentName = 'Alex Rivera';
  const sessionTopic = 'Mock interview: graphs & dynamic programming';

  const [isMobile, setIsMobile] = useState(false);
  const [files] = useState<CodeFile[]>(sampleFiles);
  const [activeFileName, setActiveFileName] = useState(sampleFiles[0].name);
  const [language, setLanguage] = useState('TypeScript');
  const [messages] = useState<ChatMessage[]>(initialMessages);
  const [output, setOutput] = useState<string[]>([]);

  const runCode = () => {
    setOutput([
      '$ running ' + activeFileName + ' …',
      '✓ [0, 1]',
      '✓ [1, 2]',
      'Process exited in 0.04s',
    ]);
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const updateIsMobile = () => setIsMobile(mediaQuery.matches);
    updateIsMobile();
    mediaQuery.addEventListener('change', updateIsMobile);
    return () => mediaQuery.removeEventListener('change', updateIsMobile);
  }, []);

  const editorTabs = (
    <Tabs defaultValue="editor" className="flex h-full min-w-0 flex-col">
      <div className="border-b border-border bg-white px-3 pt-2">
        <TabsList>
          <TabsTrigger value="editor">Editor</TabsTrigger>
          <TabsTrigger value="notes">Session notes</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="editor" className="mt-0 min-h-0 flex-1">
        <CodeEditor
          files={files}
          activeFileName={activeFileName}
          onSelectFile={setActiveFileName}
          language={language}
          onLanguageChange={setLanguage}
          output={output}
          onRun={runCode}
        />
      </TabsContent>
      <TabsContent value="notes" className="mt-0 min-h-0 flex-1 overflow-auto bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-foreground">Session notes</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Shared notes for this session appear here. Collaborative note editing
          (via Yjs) activates with the real-time backend.
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-foreground">
          <li>Review two-pointer vs. hash map trade-offs</li>
          <li>Alex to redo 3 graph problems before Thursday</li>
          <li>Next session: dynamic programming patterns</li>
        </ul>
      </TabsContent>
    </Tabs>
  );

  if (isMobile) {
    return (
      <main className="min-h-screen space-y-3 bg-slate-950 p-3">
        <div className="h-[28rem] overflow-hidden rounded-xl">
          <VideoPanel
            mentorName={mentor.name}
            mentorAvatar={mentor.avatarUrl}
            studentName={studentName}
            sessionTopic={sessionTopic}
          />
        </div>
        <div className="h-[26rem] overflow-hidden rounded-xl border border-slate-800">
          <ChatPanel messages={messages} mentorName={mentor.name} studentName={studentName} />
        </div>
        <div className="h-[32rem] min-w-0 overflow-hidden rounded-xl border border-slate-800">
          {editorTabs}
        </div>
      </main>
    );
  }

  return (
    <div className="flex h-screen min-w-0 flex-col bg-slate-950">
      <PanelGroup direction="horizontal" className="min-h-0 min-w-0 flex-1 gap-1.5 p-1.5">
        {/* Left: video + chat */}
        <Panel defaultSize={30} minSize={20} className="min-w-0">
          <PanelGroup direction="vertical" className="min-h-0 min-w-0 gap-1.5">
            <Panel defaultSize={62} minSize={30}>
              <div className="h-full overflow-hidden rounded-xl">
                <VideoPanel
                  mentorName={mentor.name}
                  mentorAvatar={mentor.avatarUrl}
                  studentName={studentName}
                  sessionTopic={sessionTopic}
                />
              </div>
            </Panel>
            <PanelResizeHandle className="h-1.5 w-full rounded-full bg-slate-800 transition-colors hover:bg-slate-600" />
            <Panel defaultSize={38} minSize={20}>
              <div className="h-full overflow-hidden rounded-xl border border-slate-800">
                <ChatPanel
                  messages={messages}
                  mentorName={mentor.name}
                  studentName={studentName}
                />
              </div>
            </Panel>
          </PanelGroup>
        </Panel>

        <PanelResizeHandle className="h-full w-1.5 rounded-full bg-slate-800 transition-colors hover:bg-slate-600" />

        {/* Right: editor area */}
        <Panel defaultSize={70} minSize={40} className="min-w-0">
          <div className="flex h-full min-w-0 gap-1.5">
            {/* File explorer */}
            <div className="w-48 shrink-0 overflow-hidden rounded-xl border border-slate-800 md:w-52">
              <FileExplorer
                files={files}
                activeFile={activeFileName}
                onSelect={setActiveFileName}
              />
            </div>
            {/* Editor with tabs (editor / output focus) */}
            <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-800">
              {editorTabs}
            </div>
          </div>
        </Panel>
      </PanelGroup>
    </div>
  );
}
