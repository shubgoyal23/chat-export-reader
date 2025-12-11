import React, { useState } from "react";
import "./App.css";

const MESSAGE_LINE_RE =
   /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s*(\d{1,2}:\d{2}(?:\s*[ap]m)?)\s*-\s*(?:(.*?):\s)?(.*)$/i;

function parseWhatsAppText(text) {
   const lines = text.split(/\r?\n/);
   const messages = [];
   let current = null;

   for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line) {
         // keep blank lines as part of message if current exists
         if (current) current.text += "\n";
         continue;
      }
      const m = line.match(MESSAGE_LINE_RE);
      if (m) {
         // new message
         const [_, datePart, timePart, maybeSender, rest] = m;
         // Normalize year (if 2-digit, assume 20xx)
         const parts = datePart.split("/");
         let day = parseInt(parts[0], 10);
         let month = parseInt(parts[1], 10) - 1; // JS months 0-11
         let year = parseInt(parts[2], 10);
         if (year < 100) year += 2000;

         // parse time: could be "1:28 pm" or "13:28"
         let timeStr = timePart.trim().toLowerCase();
         let hours = 0,
            minutes = 0;
         const tt = timeStr.match(/^(\d{1,2}):(\d{2})(?:\s*([ap]m))?$/i);
         if (tt) {
            hours = parseInt(tt[1], 10);
            minutes = parseInt(tt[2], 10);
            const ampm = tt[3];
            if (ampm) {
               if (ampm.toLowerCase() === "pm" && hours !== 12) hours += 12;
               if (ampm.toLowerCase() === "am" && hours === 12) hours = 0;
            }
         }
         const dateObj = new Date(year, month, day, hours, minutes);

         current = {
            date: dateObj,
            dateKey: dateObj.toISOString().slice(0, 10), // YYYY-MM-DD for grouping
            time: dateObj.toLocaleTimeString([], {
               hour: "2-digit",
               minute: "2-digit",
            }),
            sender: maybeSender ? maybeSender.trim() : null,
            text: rest || "",
            raw: line,
         };
         messages.push(current);
      } else {
         // continuation of previous message
         if (current) {
            current.text += "\n" + line;
         } else {
            // fallback: treat as system message with today's date
            const now = new Date();
            current = {
               date: now,
               dateKey: now.toISOString().slice(0, 10),
               time: now.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
               }),
               sender: null,
               text: line,
               raw: line,
            };
            messages.push(current);
         }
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
   // sort groups by date ascending
   const keys = Object.keys(groups).sort();
   return keys.map((k) => ({
      dateKey: k,
      messages: groups[k].sort((a, b) => a.date - b.date),
   }));
}

export default function App() {
   const [fileName, setFileName] = useState(null);
   const [groups, setGroups] = useState([]);
   const [myName, setMyName] = useState(""); // set to your contact name to align "me" bubbles
   const [rawCount, setRawCount] = useState(0);

   function handleFile(e) {
      const f = e.target.files[0];
      if (!f) return;
      setFileName(f.name);
      const reader = new FileReader();
      reader.onload = () => {
         const text = reader.result;
         const parsed = parseWhatsAppText(text);
         setRawCount(parsed.length);
         const g = groupByDate(parsed);
         // If myName empty, try to guess: pick a sender that occurs most (not perfect but helpful)
         if (!myName) {
            const counts = {};
            for (const msg of parsed)
               if (msg.sender)
                  counts[msg.sender] = (counts[msg.sender] || 0) + 1;
            const most = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
            if (most) setMyName(most[0]); // set guess (you can change)
         }
         setGroups(g);
      };
      reader.readAsText(f);
   }

   return (
      <div className="app">
         <header className="topbar">
            <h1>WhatsApp Export Viewer</h1>
            <div className="controls">
               <input type="file" accept=".txt" onChange={handleFile} />
               <label>
                  My name:
                  <input
                     value={myName}
                     onChange={(e) => setMyName(e.target.value)}
                     placeholder="Type your contact name as in export"
                  />
               </label>
            </div>
         </header>

         <main className="content">
            {fileName ? (
               <p className="meta">
                  Loaded: <strong>{fileName}</strong> — messages parsed:{" "}
                  {rawCount}. (Reference export: see uploaded file).{" "}
               </p>
            ) : (
               <p className="meta">
                  Choose your exported WhatsApp .txt file to start.
               </p>
            )}

            {groups.map((group) => (
               <section key={group.dateKey} className="day-group">
                  <div className="day-divider">
                     <span>
                        {new Date(group.dateKey).toLocaleDateString([], {
                           weekday: "short",
                           year: "numeric",
                           month: "short",
                           day: "numeric",
                        })}
                     </span>
                  </div>

                  <div className="messages">
                     {group.messages.map((m, idx) => {
                        const isMe =
                           m.sender &&
                           myName &&
                           m.sender.trim() === myName.trim();
                        return (
                           <div
                              key={group.dateKey + "-" + idx}
                              className={`message-row ${isMe ? "me" : "other"}`}
                           >
                              {!isMe && (
                                 <div className="sender">
                                    {m.sender || "System"}
                                 </div>
                              )}
                              <div className="bubble">
                                 <div className="bubble-text">
                                    {m.text.split("\n").map((line, i) => (
                                       <div key={i}>{line}</div>
                                    ))}
                                 </div>
                                 <div className="meta-time">{m.time}</div>
                              </div>
                              {isMe && (
                                 <div className="sender me-label">You</div>
                              )}
                           </div>
                        );
                     })}
                  </div>
               </section>
            ))}
         </main>

         <footer className="footer">
            <small>
               Client-side only. Parse format supports common WhatsApp export
               patterns.
            </small>
         </footer>
      </div>
   );
}
