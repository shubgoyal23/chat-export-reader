import React, { useState } from "react";
import "./index.css"; // Only tailwind imports

const MESSAGE_LINE_RE =
   /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s*(\d{1,2}:\d{2}(?:\s*[ap]m)?)\s*-\s*(?:(.*?):\s)?(.*)$/i;

function parseWhatsAppText(text) {
   const lines = text.split(/\r?\n/);
   const messages = [];
   let current = null;

   for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line) {
         if (current) current.text += "\n";
         continue;
      }

      const m = line.match(MESSAGE_LINE_RE);
      if (m) {
         const [_, datePart, timePart, maybeSender, rest] = m;

         const parts = datePart.split("/");
         let day = parseInt(parts[0]);
         let month = parseInt(parts[1]) - 1;
         let year = parseInt(parts[2]);
         if (year < 100) year += 2000;

         let timeStr = timePart.trim().toLowerCase();
         let hours = 0,
            minutes = 0;
         const tt = timeStr.match(/^(\d{1,2}):(\d{2})(?:\s*([ap]m))?$/i);
         if (tt) {
            hours = parseInt(tt[1], 10);
            minutes = parseInt(tt[2], 10);
            const ampm = tt[3];
            if (ampm) {
               if (ampm === "pm" && hours !== 12) hours += 12;
               if (ampm === "am" && hours === 12) hours = 0;
            }
         }

         const dateObj = new Date(year, month, day, hours, minutes);

         current = {
            date: dateObj,
            dateKey: dateObj.toISOString().slice(0, 10),
            time: dateObj.toLocaleTimeString([], {
               hour: "2-digit",
               minute: "2-digit",
            }),
            sender: maybeSender || null,
            text: rest,
         };
         messages.push(current);
      } else {
         if (current) current.text += "\n" + line;
      }
   }
   return messages;
}

function groupByDate(messages) {
   const groups = {};
   for (const m of messages) {
      if (!groups[m.dateKey]) groups[m.dateKey] = [];
      groups[m.dateKey].push(m);
   }
   return Object.keys(groups)
      .sort()
      .map((k) => ({ dateKey: k, messages: groups[k] }));
}

export default function App() {
   const [fileName, setFileName] = useState(null);
   const [groups, setGroups] = useState([]);
   const [myName, setMyName] = useState("");
   const [rawCount, setRawCount] = useState(0);

   function handleFile(e) {
      const f = e.target.files[0];
      if (!f) return;

      setFileName(f.name);

      const reader = new FileReader();
      reader.onload = () => {
         const text = reader.result;
         const parsed = parseWhatsAppText(text);

         const nameCounts = {};
         parsed.forEach((m) => {
            if (m.sender)
               nameCounts[m.sender] = (nameCounts[m.sender] || 0) + 1;
         });

         const guessedMyName = Object.entries(nameCounts).sort(
            (a, b) => b[1] - a[1]
         )[0];

         if (guessedMyName && !myName) setMyName(guessedMyName[0]);

         setRawCount(parsed.length);
         setGroups(groupByDate(parsed));
      };

      reader.readAsText(f);
   }

   return (
      <div className="flex flex-col min-h-screen bg-[#e5ddd5]">
         {/* HEADER */}
         <header className="bg-teal-700 text-white p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="font-semibold text-lg">WhatsApp Chat Viewer</h1>

            <div className="flex flex-col sm:flex-row gap-3">
               <input
                  type="file"
                  accept=".txt"
                  onChange={handleFile}
                  className="text-white"
               />

               <input
                  value={myName}
                  onChange={(e) => setMyName(e.target.value)}
                  placeholder="Your name as in chat"
                  className="px-3 py-1 rounded bg-white text-black"
               />
            </div>
         </header>

         {/* MAIN */}
         <main className="flex-1 overflow-y-auto p-3 w-full max-w-xl mx-auto">
            {fileName && (
               <div className="text-sm text-gray-700 mb-2">
                  Loaded: <strong>{fileName}</strong> — {rawCount} messages
               </div>
            )}

            {!fileName && (
               <p className="text-gray-600 text-center mt-4">
                  Upload a WhatsApp chat export (.txt)
               </p>
            )}

            {groups.map((group) => (
               <section key={group.dateKey} className="my-6">
                  <div className="flex justify-center mb-4">
                     <span className="bg-black/20 text-xs text-white px-3 py-1 rounded-full">
                        {new Date(group.dateKey).toLocaleDateString()}
                     </span>
                  </div>

                  <div className="flex flex-col gap-3">
                     {group.messages.map((m, idx) => {
                        const isMe =
                           m.sender &&
                           myName &&
                           m.sender.trim().toLowerCase() ===
                              myName.trim().toLowerCase();

                        return (
                           <div
                              key={idx}
                              className={`flex flex-col ${
                                 isMe ? "items-end" : "items-start"
                              }`}
                           >
                              {!isMe && (
                                 <div className="text-xs text-gray-600 mb-1">
                                    {m.sender || "System"}
                                 </div>
                              )}

                              <div
                                 className={`px-3 py-2 rounded-lg shadow text-sm whitespace-pre-wrap break-words max-w-[85%] sm:max-w-[75%] ${
                                    isMe ? "bg-green-100" : "bg-white"
                                 }`}
                              >
                                 {m.text}

                                 <div className="text-[10px] text-gray-600 text-right mt-1">
                                    {m.time}
                                 </div>
                              </div>
                           </div>
                        );
                     })}
                  </div>
               </section>
            ))}
         </main>

         <footer className="text-center py-3 text-gray-600 text-sm">
            Client-side only. No data uploaded anywhere.
         </footer>
      </div>
   );
}
