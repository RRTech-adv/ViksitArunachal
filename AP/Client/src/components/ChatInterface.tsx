import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { X, Send, Bot, User, Maximize2, Minimize2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid } from "recharts";

// Component to format chat messages with proper rendering
const FormattedMessage = ({ content }: { content: string }) => {
  // Try to render structured blocks first (table/chart)
  const structured = renderStructuredBlocks(content);
  if (structured) return structured;

  // Pre-tokenize by fenced code blocks to avoid showing raw backticks
  type Token = { type: 'code'; lang?: string; text: string } | { type: 'text'; text: string };
  const tokens: Token[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\s*([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', text: content.slice(lastIndex, match.index) });
    }
    tokens.push({ type: 'code', lang: match[1] || undefined, text: match[2].trim() });
    lastIndex = fenceRegex.lastIndex;
  }
  if (lastIndex < content.length) {
    tokens.push({ type: 'text', text: content.slice(lastIndex) });
  }

  // Helper: render inline code within a line and apply links/emphasis to plain text
  const renderInline = (text: string): React.ReactNode[] => {
    const stylizePlain = (s: string): React.ReactNode[] => {
      // Markdown links [text](url)
      const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
      const urlRegex = /(https?:\/\/[^\s]+)/g;
      const italicRegex = /(?:\*(?!\*)([^*]+?)\*(?!\*))|(?:_([^_]+?)_)/g; // *text* or _text_

      const applyLinks = (input: string): React.ReactNode[] => {
        const out: React.ReactNode[] = [];
        let idx = 0;
        let m: RegExpExecArray | null;
        while ((m = linkRegex.exec(input)) !== null) {
          if (m.index > idx) out.push(input.slice(idx, m.index));
          out.push(
            <a key={`lnk-${out.length}`} href={m[2]} target="_blank" rel="noreferrer" className="underline text-primary">
              {m[1]}
            </a>
          );
          idx = m.index + m[0].length;
        }
        if (idx < input.length) out.push(input.slice(idx));
        // Now auto-link plain URLs inside leftover strings
        const out2: React.ReactNode[] = [];
        out.forEach((node, i) => {
          if (typeof node !== 'string') { out2.push(node); return; }
          let last = 0; let mm: RegExpExecArray | null;
          while ((mm = urlRegex.exec(node)) !== null) {
            if (mm.index > last) out2.push(node.slice(last, mm.index));
            out2.push(
              <a key={`url-${i}-${out2.length}`} href={mm[1]} target="_blank" rel="noreferrer" className="underline text-primary">
                {mm[1]}
              </a>
            );
            last = mm.index + mm[0].length;
          }
          if (last < node.length) out2.push(node.slice(last));
        });
        return out2;
      };

      const applyItalics = (nodes: React.ReactNode[]): React.ReactNode[] => {
        const res: React.ReactNode[] = [];
        nodes.forEach((node, i) => {
          if (typeof node !== 'string') { res.push(node); return; }
          const str = node;
          let last = 0; let m: RegExpExecArray | null;
          while ((m = italicRegex.exec(str)) !== null) {
            if (m.index > last) res.push(str.slice(last, m.index));
            const txt = (m[1] || m[2] || '').trim();
            res.push(<em key={`em-${i}-${res.length}`} className="italic">{txt}</em>);
            last = m.index + m[0].length;
          }
          if (last < str.length) res.push(str.slice(last));
        });
        return res;
      };

      return applyItalics(applyLinks(s));
    };

    const parts: React.ReactNode[] = [];
    const inlineCode = /`([^`]+)`/g;
    let i = 0;
    let m: RegExpExecArray | null;
    while ((m = inlineCode.exec(text)) !== null) {
      if (m.index > i) parts.push(...stylizePlain(text.substring(i, m.index)));
      parts.push(
        <code key={`code-${parts.length}`} className="px-1 py-0.5 rounded bg-muted font-mono text-xs">
          {m[1]}
        </code>
      );
      i = m.index + m[0].length;
    }
    if (i < text.length) parts.push(...stylizePlain(text.substring(i)));
    return parts.length ? parts : [text];
  };

  const formattedBlocks: React.ReactNode[] = [];

  // Process each token: text tokens go through markdown-lite formatting, code tokens render as pre blocks
  tokens.forEach((token, tokenIdx) => {
    if (token.type === 'code') {
      formattedBlocks.push(
        <div key={`codeblock-${tokenIdx}`} className="my-2">
          <pre className="whitespace-pre-wrap break-words rounded border border-border bg-muted p-3 text-xs overflow-x-auto">
            {token.text}
          </pre>
        </div>
      );
      return;
    }

    // Split content into lines for processing
    const lines = token.text.split('\n');
    const formattedLines: React.ReactNode[] = [];
    let inBulletList = false;
    let inNumberedList = false;
    let bulletItems: string[] = [];
    let numberedItems: string[] = [];

    // Handle bold text (markdown style)
    const processBold = (lineText: string): React.ReactNode[] => {
      const parts: React.ReactNode[] = [];
      const boldRegex = /\*\*(.+?)\*\*/g;
      let lastIndexBold = 0;
      let boldMatch;
      
      while ((boldMatch = boldRegex.exec(lineText)) !== null) {
        if (boldMatch.index > lastIndexBold) {
          parts.push(renderInline(lineText.substring(lastIndexBold, boldMatch.index)));
        }
        parts.push(<strong key={`bold-${parts.length}`} className="font-bold text-foreground">{renderInline(boldMatch[1])}</strong>);
        lastIndexBold = boldMatch.index + boldMatch[0].length;
      }
      
      if (lastIndexBold < lineText.length) {
        parts.push(renderInline(lineText.substring(lastIndexBold)));
      }
      
      return parts.length > 0 ? parts : [renderInline(lineText)];
    };

    const flushBulletList = () => {
      if (bulletItems.length > 0) {
        formattedLines.push(
          <ul key={`bullet-list-${formattedLines.length}`} className="list-disc list-inside space-y-1 ml-2 mt-2 mb-2">
            {bulletItems.map((item, idx) => (
              <li key={idx} className="text-sm leading-relaxed">{processBold(item.trim())}</li>
            ))}
          </ul>
        );
        bulletItems = [];
        inBulletList = false;
      }
    };

    const flushNumberedList = () => {
      if (numberedItems.length > 0) {
        formattedLines.push(
          <ol key={`numbered-list-${formattedLines.length}`} className="list-decimal list-inside space-y-1 ml-2 mt-2 mb-2">
            {numberedItems.map((item, idx) => (
              <li key={idx} className="text-sm leading-relaxed">{processBold(item.trim())}</li>
            ))}
          </ol>
        );
        numberedItems = [];
        inNumberedList = false;
      }
    };

    const flushAllLists = () => {
      flushBulletList();
      flushNumberedList();
    };

    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      if (/^\d+\.\s/.test(trimmedLine)) {
        flushBulletList();
        if (!inNumberedList) inNumberedList = true;
        const itemText = trimmedLine.replace(/^\d+\.\s/, '');
        numberedItems.push(itemText);
        return;
      }

      if (/^[-•*]\s/.test(trimmedLine)) {
        flushNumberedList();
        if (!inBulletList) inBulletList = true;
        const itemText = trimmedLine.replace(/^[-•*]\s/, '');
        bulletItems.push(itemText);
        return;
      }

      if (inBulletList || inNumberedList) {
        flushAllLists();
      }

      if (trimmedLine === '') {
        formattedLines.push(<br key={`br-${tokenIdx}-${index}`} />);
        return;
      }

      if (trimmedLine.startsWith('###')) {
        formattedLines.push(
          <h3 key={`h3-${tokenIdx}-${index}`} className="font-semibold text-base mt-3 mb-2">
            {processBold(trimmedLine.replace(/^###\s*/, ''))}
          </h3>
        );
      } else if (trimmedLine.startsWith('##')) {
        formattedLines.push(
          <h2 key={`h2-${tokenIdx}-${index}`} className="font-bold text-lg mt-4 mb-2">
            {processBold(trimmedLine.replace(/^##\s*/, ''))}
          </h2>
        );
      } else {
        formattedLines.push(
          <p key={`p-${tokenIdx}-${index}`} className="text-sm leading-relaxed mb-2 last:mb-0">
            {processBold(trimmedLine)}
          </p>
        );
      }
    });

    flushAllLists();
    formattedBlocks.push(<div key={`text-${tokenIdx}`} className="space-y-1">{formattedLines}</div>);
  });

  return <div className="space-y-2">{formattedBlocks}</div>;
};

function extractBlock(content: string, tag: "table" | "chart") {
  const fence = new RegExp("```" + tag + "\\s*([\\s\\S]*?)```", "i");
  const match = content.match(fence);
  if (!match) return null;
  let raw = match[1].trim();
  // Strip nested ```json fences if present
  if (/^```json/i.test(raw)) {
    raw = raw.replace(/^```json\s*/i, "");
    const endIdx = raw.lastIndexOf("```");
    if (endIdx !== -1) raw = raw.slice(0, endIdx).trim();
  }
  // Extract first JSON object
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    raw = raw.slice(start, end + 1);
  }
  // Try strict parse, then a lenient single-quote replacement
  try {
    return JSON.parse(raw);
  } catch {
    try {
      const fixed = raw
        .replace(/\r?\n/g, " ")
        .replace(/'/g, '"')
        .replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(fixed);
    } catch {
      return null;
    }
  }
}

function ChartViewer({ spec }: { spec: any }) {
  const [chartType, setChartType] = useState<string>(spec.type || "bar");
  const data: any[] = Array.isArray(spec.data) ? spec.data : [];
  const xKey: string = spec.xKey || "x";
  const series: { name: string; dataKey: string; color?: string; stackId?: string }[] = Array.isArray(spec.series) ? spec.series : [];
  const title: string | undefined = spec.title;

  const config: Record<string, { label: string; color?: string }> = {};
  series.forEach((s) => {
    config[s.dataKey] = { label: s.name, color: s.color } as any;
  });

  const palette = ["#2563eb", "#16a34a", "#f59e0b", "#ef4444", "#7c3aed", "#0ea5e9"];

  const Toolbar = (
    <div className="flex items-center justify-between mb-2">
      {title ? <div className="font-semibold text-sm">{title}</div> : <div />}
      <div className="flex items-center gap-2">
        <label className="text-xs text-muted-foreground">Type</label>
        <select
          className="border border-border rounded px-2 py-1 text-xs bg-background"
          value={chartType}
          onChange={(e) => setChartType(e.target.value)}
        >
          <option value="bar">Bar</option>
          <option value="line">Line</option>
          <option value="area">Area</option>
          <option value="pie">Pie</option>
          <option value="scatter">Scatter</option>
          <option value="stacked">Stacked Bar</option>
        </select>
      </div>
    </div>
  );

  // Compute a wide canvas when many x categories; allow horizontal scroll
  const approxCategoryWidth = 80; // px per category for readability
  const chartWidth = Math.max(600, Math.min(2400, approxCategoryWidth * Math.max(1, data.length)));
  const truncate = (s: any) => {
    const str = String(s ?? "");
    return str.length > 14 ? str.slice(0, 12) + "…" : str;
  };

  const commonAxes = {
    x: <XAxis dataKey={xKey} interval={0} tickFormatter={truncate} tick={{ angle: -30, dy: 10, fontSize: 11 }} height={50} />,
    y: <YAxis width={60} tick={{ fontSize: 11 }} />,
  };

  const labelFormatter = (_: any, payload?: any[]) => {
    try {
      if (payload && payload.length > 0) {
        const raw = payload[0]?.payload?.[xKey];
        return String(raw ?? "");
      }
    } catch {}
    return "";
  };

  const renderBarOrLine = (as: "bar" | "line", stacked: boolean = false) => (
    <div className="overflow-x-auto">
      <div style={{ width: chartWidth }}>
        <ChartContainer config={config} className="w-full h-64 aspect-auto">
          {as === "line" ? (
            <LineChart data={data} margin={{ bottom: 30, right: 20, left: 10, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" />
              {commonAxes.x}
              {commonAxes.y}
              <ChartTooltip content={<ChartTooltipContent labelFormatter={labelFormatter} />} />
              <ChartLegend verticalAlign="top" content={<ChartLegendContent className="flex flex-wrap gap-3" />} />
              {series.map((s) => (
                <Line key={s.dataKey} type="monotone" dataKey={s.dataKey} stroke={`var(--color-${s.dataKey})`} dot={false} />
              ))}
            </LineChart>
          ) : (
            <BarChart data={data} margin={{ bottom: 30, right: 20, left: 10, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" />
              {commonAxes.x}
              {commonAxes.y}
              <ChartTooltip content={<ChartTooltipContent labelFormatter={labelFormatter} />} />
              <ChartLegend verticalAlign="top" content={<ChartLegendContent className="flex flex-wrap gap-3" />} />
              {series.map((s) => (
                <Bar key={s.dataKey} dataKey={s.dataKey} stackId={stacked ? (s.stackId || "stack") : undefined} fill={`var(--color-${s.dataKey})`} />
              ))}
            </BarChart>
          )}
        </ChartContainer>
      </div>
    </div>
  );

  const renderArea = () => (
    <div className="overflow-x-auto">
      <div style={{ width: chartWidth }}>
        <ChartContainer config={config} className="w-full h-64 aspect-auto">
          <AreaChart data={data} margin={{ bottom: 30, right: 20, left: 10, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            {commonAxes.x}
            {commonAxes.y}
            <ChartTooltip content={<ChartTooltipContent labelFormatter={labelFormatter} />} />
            <ChartLegend verticalAlign="top" content={<ChartLegendContent className="flex flex-wrap gap-3" />} />
            {series.map((s) => (
              <Area key={s.dataKey} type="monotone" dataKey={s.dataKey} stroke={`var(--color-${s.dataKey})`} fill={`var(--color-${s.dataKey})`} />
            ))}
          </AreaChart>
        </ChartContainer>
      </div>
    </div>
  );

  const renderPie = () => {
    const dataKey = series[0]?.dataKey || "value";
    const nameKey = xKey;
    return (
      <ChartContainer config={config} className="w-full h-64 aspect-auto">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend verticalAlign="top" content={<ChartLegendContent className="flex flex-wrap gap-3" />} />
          <Pie data={data} dataKey={dataKey} nameKey={nameKey} outerRadius={100} label labelLine={false}>
            {data.map((_, idx) => (
              <Cell key={`cell-${idx}`} fill={palette[idx % palette.length]} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
    );
  };

  const renderScatter = () => (
    <div className="overflow-x-auto">
      <div style={{ width: chartWidth }}>
        <ChartContainer config={config} className="w-full h-64 aspect-auto">
          <ScatterChart margin={{ bottom: 30, right: 20, left: 10, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            {commonAxes.x}
            {commonAxes.y}
            <ChartTooltip content={<ChartTooltipContent labelFormatter={labelFormatter} />} />
            <ChartLegend verticalAlign="top" content={<ChartLegendContent className="flex flex-wrap gap-3" />} />
            {series.map((s, i) => (
              <Scatter key={s.dataKey} name={s.name} data={data.map(d => ({ x: d[xKey], y: d[s.dataKey] }))} fill={palette[i % palette.length]} />
            ))}
          </ScatterChart>
        </ChartContainer>
      </div>
    </div>
  );

  return (
    <div className="space-y-2">
      {Toolbar}
      {chartType === "line" && renderBarOrLine("line")}
      {chartType === "bar" && renderBarOrLine("bar")}
      {chartType === "area" && renderArea()}
      {chartType === "pie" && renderPie()}
      {chartType === "scatter" && renderScatter()}
      {chartType === "stacked" && renderBarOrLine("bar", true)}
    </div>
  );
}

function TableViewer({ spec }: { spec: any }) {
  const [dense, setDense] = useState(false);
  const title: string | undefined = spec.title;
  const columns: string[] = spec.columns || [];
  const rows: any[][] = spec.rows || [];
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        {title ? <div className="font-semibold text-sm">{title}</div> : <div />}
        <div className="flex items-center gap-2">
          <label className="text-xs text-muted-foreground">Dense</label>
          <input type="checkbox" checked={dense} onChange={(e) => setDense(e.target.checked)} />
        </div>
      </div>
      <div className="w-full overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((col: string) => (
                <TableHead key={col} className={dense ? "px-2 py-2" : undefined}>{col}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, idx) => (
              <TableRow key={idx}>
                {r.map((cell, cidx) => (
                  <TableCell key={cidx} className={dense ? "px-2 py-2" : undefined}>{String(cell)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function renderStructuredBlocks(content: string): React.ReactNode | null {
  const table = extractBlock(content, "table");
  if (table) {
    return <TableViewer spec={table} />;
  }

  const chart = extractBlock(content, "chart");
  if (chart) {
    return <ChartViewer spec={chart} />;
  }

  return null;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface ChatInterfaceProps {
  isOpen: boolean;
  onClose: () => void;
  district: string;
  embed?: boolean;
}

const ChatInterface = ({ isOpen, onClose, district, embed = false }: ChatInterfaceProps) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: `Hello! I'm your AI assistant for ${district} district analytics. Ask me anything about schemes, achievements, or specific sectors.`
    }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Reset messages when district changes so each district has its own chat
    setMessages([
      {
        role: "assistant",
        content: `Hello! I'm your AI assistant for ${district} district analytics. Ask me anything about schemes, achievements, or specific sectors.`
      }
    ]);
  }, [district]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isFullscreen]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content: input };
    setMessages(prev => [...prev, userMessage]);
    const queryText = input;
    setInput("");
    setIsLoading(true);

    try {
      // Call backend API
      const { api } = await import("@/lib/api");
      const response = await api.chat(queryText, district);
      
      const assistantMessage: Message = {
        role: "assistant",
        content: response.response
      };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        role: "assistant",
        content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const containerClasses = embed
    ? "relative w-full h-[85vh] animate-slide-in"
    : isFullscreen
      ? "fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 animate-slide-in"
      : "fixed bottom-4 right-4 w-96 h-[600px] z-50 animate-slide-in";

  const scrollMaxHeight = embed
    ? 'calc(85vh - 220px)'
    : (isFullscreen ? 'calc(85vh - 220px)' : 'calc(600px - 180px)');

  return (
    <div className={containerClasses}>
      <Card className={embed ? "w-full h-full flex flex-col shadow-elevated border border-border/60 rounded-xl overflow-hidden" : (isFullscreen ? "w-full max-w-5xl h-[85vh] flex flex-col shadow-elevated border border-border/60 rounded-xl overflow-hidden" : "h-full flex flex-col shadow-elevated") }>
        <CardHeader className={embed ? "gradient-government text-primary-foreground px-6 py-4" : (isFullscreen ? "gradient-government text-primary-foreground px-6 py-5" : "gradient-government text-primary-foreground") }>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center space-x-3">
              <div className="h-9 w-9 rounded-full bg-white/15 grid place-items-center">
                <Bot className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="tracking-wide">AI Assistant</span>
              {(isFullscreen || embed) && (
                <span className="ml-2 inline-flex items-center gap-2 text-xs bg-white/15 px-2 py-1 rounded-full">
                  <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
                  {district}
                </span>
              )}
            </CardTitle>
            <div className="flex items-center gap-1">
              {!embed && (
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => setIsFullscreen((v) => !v)}
                  className="text-primary-foreground hover:bg-white/20"
                  aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                >
                  {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
                </Button>
              )}
              {!embed && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={onClose}
                  className="text-primary-foreground hover:bg-white/20"
                  aria-label="Close chat"
                >
                  <X className="h-5 w-5" />
                </Button>
              )}
            </div>
          </div>
          {!isFullscreen && !embed && (
            <p className="text-sm text-primary-foreground/90 mt-1">
              {district} District Analytics
            </p>
          )}
        </CardHeader>
        
        <CardContent className={embed ? "flex-1 flex flex-col p-0 overflow-hidden bg-background" : (isFullscreen ? "flex-1 flex flex-col p-0 overflow-hidden bg-background" : "flex-1 flex flex-col p-0 overflow-hidden") }>
          <div 
            className={embed ? "flex-1 overflow-y-auto p-6" : "flex-1 overflow-y-auto p-4"}
            ref={scrollRef}
            style={{ 
              maxHeight: scrollMaxHeight,
              scrollBehavior: 'smooth',
              backgroundImage: 'radial-gradient(hsla(0,0%,100%,0.6) 1px, transparent 1px)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0'
            }}
          >
            <div className="space-y-4">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex items-start space-x-2 ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div className="bg-primary text-primary-foreground rounded-full p-2 flex-shrink-0 shadow-sm">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-card border ${
                      message.role === "user"
                        ? "bg-primary text-primary-foreground border-transparent"
                        : "bg-muted text-foreground border-border"
                    }`}
                  >
                    {message.role === "assistant" ? (
                      <FormattedMessage content={message.content} />
                    ) : (
                      <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
                    )}
                  </div>
                  {message.role === "user" && (
                    <div className="bg-secondary text-secondary-foreground rounded-full p-2 flex-shrink-0 shadow-sm">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="flex items-start space-x-2">
                  <div className="bg-primary text-primary-foreground rounded-full p-2 flex-shrink-0 shadow-sm">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="bg-muted text-foreground rounded-2xl px-4 py-3 shadow-card border border-border">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                      <span className="typing-dot" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={embed ? "px-6 pb-6 pt-4 border-t border-border bg-card" : (isFullscreen ? "px-6 pb-6 pt-4 border-t border-border bg-card" : "p-4 border-t border-border") }>
            <div className="flex space-x-2">
              <Input
                placeholder={embed ? "Ask questions or say: Compare Tawang vs Itanagar, show as bar chart" : (isFullscreen ? "Ask questions or say: Compare Tawang vs Itanagar, show as bar chart" : "Ask about schemes, achievements... Try: Compare Tawang vs Itanagar, show as bar chart")}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleSend()}
                disabled={isLoading}
                className={embed ? "h-12 rounded-full shadow-inner" : (isFullscreen ? "h-12 rounded-full shadow-inner" : undefined)}
              />
              <Button 
                onClick={handleSend} 
                disabled={isLoading || !input.trim()}
                size={embed ? "lg" : (isFullscreen ? "lg" : "icon")}
                className={embed ? "rounded-full px-6" : (isFullscreen ? "rounded-full px-6" : undefined)}
                variant={embed ? "accent" : (isFullscreen ? "accent" : undefined)}
                title="Send"
              >
                <Send className="h-4 w-4" />
                {(isFullscreen || embed) && <span className="ml-2">Send</span>}
              </Button>
            </div>
            {(isFullscreen || embed) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  "Show district summary",
                  `Compare ${district} vs Itanagar, table`,
                  "Plot bar chart of health coverage",
                  "As of 2024-09-30 status"
                ].map((s, idx) => (
                  <Button key={idx} variant="outline" size="sm" onClick={() => { setInput(s); setTimeout(() => handleSend(), 0); }}>
                    {s}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <style>{`
        @keyframes slide-in {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        .animate-slide-in {
          animation: slide-in 0.3s ease-out;
        }
        @keyframes blink {
          0% { opacity: 0.2; }
          20% { opacity: 1; }
          100% { opacity: 0.2; }
        }
        .typing-dot {
          width: 6px; height: 6px; border-radius: 9999px; background: hsl(var(--foreground));
          animation: blink 1.4s infinite both;
          display:inline-block;
        }
        .typing-dot:nth-child(2) { animation-delay: 0.2s; }
        .typing-dot:nth-child(3) { animation-delay: 0.4s; }
        .chat-code pre {
          background: hsl(var(--muted));
          border-radius: 0.5rem;
        }
      `}</style>
    </div>
  );
};

export default ChatInterface;
