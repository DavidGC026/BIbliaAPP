const joplinUrl = process.env.JOPLIN_API_URL;
const joplinToken = process.env.JOPLIN_API_TOKEN;

if (!joplinUrl || !joplinToken) {
  throw new Error("Set JOPLIN_API_URL and JOPLIN_API_TOKEN to test a Joplin instance.");
}

async function testEndpoint(path) {
  const headers = {
    "Content-Type": "application/json",
    "Cookie": `sessionId=${joplinToken}`,
    "X-API-AUTH": joplinToken,
  };
  try {
    const res = await fetch(`${joplinUrl}${path}`, { headers });
    console.log(`GET ${path} -> Status: ${res.status}`);
    if (res.ok) {
      const text = await res.text();
      try {
        const data = JSON.parse(text);
        console.log(`  JSON response (first 2 items/keys):`, Object.keys(data), data.items ? data.items.slice(0, 2) : data);
      } catch {
        console.log(`  Text response (first 100 chars):`, text.slice(0, 100));
      }
    } else {
      console.log(`  Error:`, await res.text());
    }
  } catch (err) {
    console.error(`  Failed GET ${path}:`, err.message);
  }
}

async function run() {
  // Try to list folders or items
  await testEndpoint("/api/items");
  await testEndpoint("/api/items?type=2");
  await testEndpoint("/api/items/root:/:/children");
  // Let's check folder children
  const VERSE_NOTES_FOLDER_ID = "b1b11a00000000000000000000000001";
  await testEndpoint(`/api/items/root:/${VERSE_NOTES_FOLDER_ID}:/children`);
}

run();
