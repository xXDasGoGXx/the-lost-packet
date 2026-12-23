const S = {};
function rand(n){ return Math.floor(Math.random()*n); }
function shuffled(arr){ const a=arr.slice(); for (let i=a.length-1;i>0;i--){ const j=rand(i+1); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

const WEATHER=["Sunny, 21 C","Light rain, 9 C","Foggy, 4 C","Windy, 13 C","Snow, -2 C","Hail, 6 C"];
const FIBRE=["congestion: heavy","congestion: light","peak-hour traffic","a quiet night","a firmware update mid-flight"];

function newRun() {
  S.ttl = 16 + rand(9);
  S.wanCost = 4 + rand(5);
  S.loopCost = 5 + rand(5);
  S.dhcpTrap = 2 + rand(5);
  S.ghostShares = Math.random() < 0.7;
  S.gatewayKind = Math.random() < 0.5;
  S.hasKey = false; S.knowsBackdoor = false;
  S.weather = WEATHER[rand(WEATHER.length)];
  S.fibre = FIBRE[rand(FIBRE.length)];
}

const nodes = {
  start: {
    text: () => "You are packet #4096, born inside a request to check the weather. Somewhere out there in the dark fibre, a laptop waits for the answer.\n\nYour header reads: TTL\n\nThe switch in front of you offers two ports.",
    choices: [
      { t: "Take the fast path - straight into the WAN", go: "wan" },
      { t: "Take the slow path - through the old copper bridge", go: "bridge" },
    ],
  },
  wan: {
    text: () => "The fibre roars. You hit full speed and feel glorious - until a firewall miles away drops half its packets on principle. A red banner scrolls past: DROP! BY POLICY.\n\nYou bounce off and tumble into a routing loop.",
    fx: () => { S.ttl -= S.wanCost; },
    choices: [
      { t: "Keep looping - maybe the loop ends", go: "loop" },
      { t: "Jump to the backup route through the bridge", go: "bridge", cond: () => S.ttl > 4 },
    ],
  },
  loop: {
    text: () => S.ghostShares
      ? "The loop is elegant, in a horrifying way. Router A sends you to Router B. Router B sends you to Router A. Each lap costs you life.\n\nAfter three laps you see it: a tiny ICPP message, a traceroute ghost, whispering the bridge's secret port number."
      : "The loop is elegant, in a horrifying way. Router A sends you to Router B. Router B sends you to Router A. Each lap costs you life.\n\nAfter three laps a traceroute ghost drifts past. 'No secret tonight, packet', it sighs. 'Just loops.'",
    fx: () => { S.ttl -= S.loopCost; if (S.ghostShares) S.knowsBackdoor = true; },
    choices: [
      { t: "Memorise the secret and dive for the bridge", go: "bridge", cond: () => S.knowsBackdoor },
      { t: "Ignore the ghost. One more lap.", go: "loop2" },
    ],
  },
  loop2: {
    text: () => "One more lap. And another. The ghost sighs in ICMP.\n\nYour TTL\n\nThe bridge port is right there, but you're running out of seconds to live.",
    fx: () => { S.ttl -= S.loopCost; },
    choices: [
      { t: "Dive for the bridge, NOW", go: "bridge" },
      { t: "Let fate decide", go: () => (S.ttl > 0 ? "bridge" : "expire") },
    ],
  },
  bridge: {
    text: () => "The old copper bridge creaks under you. Slow, warm, safe. Halfway across, a rogue DHCP server offers you a free lease and a shortcut.\n\nIt smells suspicious. Everything free smells suspicious.",
    choices: [
      { t:  "Accept the free lease", go: "lease" },
      { t: "Decline politely and keep crossing", go: "cross" },
      { t: "Ask the DHCP server for its secret", go: "dhcpsecret", cond: () => S.knowsBackdoor },
    ],
  },
  lease: {
    text: () => "The lease is a trap. The 'shortcut' dumps you into a VLAN with no exit except a captive portal demanding you 'accept all cookies'.\n\nYou accept. The portal accepts you. You are a cookie now, in a way.",
    fx: () => { S.ttl -= S.dhcpTrap; },
    choices: [
      { t: "Escape through the portal's back door (port 8443)", go: "cross" },
      { t: "Live as a cookie", go: "cookie" },
    ],
  },
  cookie: {
    text: () => "You are a cookie. You are stored. You are not delivered.\n\nWeeks pass. The laptop forgets its weather request. Somewhere, a sysadmin clears the browser cache, and you are gone - but happy, in a flat sugary way.",
    end: "THE END - a sweet, static end.",
  },
  dhcpsecret: {
    text: () => "You wisper the ghost's port number. The DHCP server's mask slips: it's a mirage run by a tired /29 subnet.\n\n'Impressive,' it says. 'Few packets know that port.' It hands you a small glowing token: an ARP key.\n\nIt opens exactly one door, anywhere.",
    fx: () => { S.hasKey = true; },
    choices: [ { t: "Thank it and cross the bridge", go: "cross" } ],
  },
  cross: {
    text: () => "You reach the far side of the bridge. Ahead: the last router before home - the default gateway. It guards the final hop jealously and demands proof of identity.\n\nMAC address? Sequence number? A riddle about subnets?",
    choices: [
      { t: "Present your ARP key", go: "keygate", cond: () => S.hasKey },
      { t: "Bluff: 'I am from 192.168.1.0/24, trust me'", go: "bluff" },
      { t: "Slip past during its ARP cache refresh", go: "slip", cond: () => S.ttl > 6 },
    ],
  },
  keygate: {
    text: () => "The gateway takes the ARP key, examines it, and - impossibly - smiles in binary.\n\n'Authenticated. Delivery window: now.'\n\nThe final hop opens like a dor in the sky.",
    choices: [ { t: "Fly home", go: "home" } ],
  },
  bluff: {
    text: () => "'Trust you,' says the gateway. 'Everyone says that.' It runs a reverse DNS lookup on you.\n\nThe lookup takes a while. You lose TTL\n\nThe gateway thinks.",
    fx: () => { S.ttl -= 5; },
    choices: [
      { t: "Keep bluffing", go: () => (S.ttl > 0 ? "bluff2" : "expire") },
      { t: "Present your ARP key", go: "keygate", cond: () => S.hasKey },
    ],
  },
  bluff2: {
    text: () => S.gatewayKind
      ? "The lookup returns: 'unknown host - suspicious'. The gateway narrows every field in its ACL table.\n\nBut your persistence amuses it. 'Fine. Pass. This once.'"
      : "The lookup returns: 'unknown host - suspicious'. The gateway narrows every field in its ACL table.\n\n'Pass? You want to PASS?' It runs a second lookup, a third, and bills you for every one.",
    fx: () => { if (!S.gatewayKind) S.ttl -= 4; },
    choices: [ { t: "Scurry through", go: () => (S.ttl > 0 ? "home" : "expire") } ],
  },
  slip: {
    text: () => "Every 300 seconds the gateway refreshes its ARP cache, and for 40 milliseconds it looks the other way.\n\nYou count the seconds. You dive.\n\nYou're through - but the window slammed shut behind you and clipped your TTL\n\nThe window closes.",
    fx: () => { S.ttl -= 3; },
    choices: [ { t: "Sprint the last hop", go: () => (S.ttl > 0 ? "home" : "expire") } ],
  },
  expire: {
    text: () => "Your TTL counter hits zero mid-flight.\n\nYou don't crash. You don't error. You simply... stop being routed. An ICMP Time Exceeded message is the last thing you ever see, and it is surprisingly kind.\n\nThe laptop will retry. Another packet will be born. But it won't be you.",
    end: "THE END - expired with dignity. (TVL reached 0.) ",
    dead: true,
  },
  home: {
    text: () => "The last hop is soft and golden: a Wi-Fi access point, humming a friendly beacon.\n\nYou land inside the laptop's network stack. The weather app is still waiting. You deliver the answer in 4 milliseconds.\n\nOutside, a human reads: '" + S.weather + "'. They never know your journey. That's the best part of the job.",
    end: "HOME - delivered. Well routed, packet #4096.",
  },
};

let current = "start";
const storyEl = document.getElementById("story");
const choicesEl = document.getElementById("choices");
const statsEl = document.getElementById("stats");

function render() {
  const n = nodes[current];
  if (n.fx) n.fx();
  storyEl.textContent = typeof n.text === "function" ? n.text() : n.text;
  choicesEl.textContent = "";
  if (n.end) {
    const p = document.createElement("div");
    p.className = n.dead ? "dead" : "end";
    p.textContent = n.end;
    choicesEl.appendChild(p);
    const again = document.createElement("button");
    again.textContent = "Play again";
    again.onclick = reset;
    choicesEl.appendChild(again);
  } else {
    shuffled(n.choices).filter(c => !c.cond || c.cond()).forEach(c => {
      const b = document.createElement("button");
      b.textContent = "> " + c.t;
      b.onclick = () => { current = typeof c.go === "function" ? c.go() : c.go; render(); };
      choicesEl.appendChild(b);
    });
  }
  statsEl.textContent = "TTL " + Math.max(0, S.ttl) + (S.hasKey ? " | ARP key" : "");
}

function reset() {
  newRun();
  current = "start";
  render();
}

newRun();
render();
