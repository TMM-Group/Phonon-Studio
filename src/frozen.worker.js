import { scanZip } from "./frozen.js";
self.onmessage = ({ data }) => {
  try {
    const bytes = scanZip(data);
    self.postMessage({ bytes }, [bytes.buffer]);
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
