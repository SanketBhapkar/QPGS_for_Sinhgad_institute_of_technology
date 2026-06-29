/**
 * Tests for SyllabusAI offline handling in syllabusAI.utils.js
 * Tests: offline check before API call, network error handling
 */

// Mock navigator.onLine
const originalOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');

describe('syllabusAI.utils.js offline handling', () => {
  beforeEach(() => {
    jest.resetModules();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('generateQuestionsAI throws offline error when navigator.onLine is false', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => false,
    });

    // Mock the env var
    process.env.REACT_APP_GEMINI_API_KEY = 'test-key';

    const { generateQuestionsAI } = require('../syllabusAI.utils');

    await expect(generateQuestionsAI({
      syllabusText: 'test',
      subject: 'Math',
      unit: 'Algebra',
      department: 'CSE',
      semester: '3',
      teacherName: 'Test',
      totalQuestions: 5,
      easyPct: 30,
      mediumPct: 40,
      defaultMarks: 5,
    })).rejects.toThrow("You're offline");

    delete process.env.REACT_APP_GEMINI_API_KEY;
  });

  test('generateQuestionsAI throws network error when fetch fails', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    process.env.REACT_APP_GEMINI_API_KEY = 'test-key';

    global.fetch.mockRejectedValue(new Error('Failed to fetch'));

    const { generateQuestionsAI } = require('../syllabusAI.utils');

    await expect(generateQuestionsAI({
      syllabusText: 'test',
      subject: 'Math',
      unit: 'Algebra',
      department: 'CSE',
      semester: '3',
      teacherName: 'Test',
      totalQuestions: 5,
      easyPct: 30,
      mediumPct: 40,
      defaultMarks: 5,
    })).rejects.toThrow('Network error');

    delete process.env.REACT_APP_GEMINI_API_KEY;
  });

  test('generateQuestionsAI throws when API key is missing', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    delete process.env.REACT_APP_GEMINI_API_KEY;

    const { generateQuestionsAI } = require('../syllabusAI.utils');

    await expect(generateQuestionsAI({
      syllabusText: 'test',
      subject: 'Math',
      unit: 'Algebra',
      department: 'CSE',
      semester: '3',
      teacherName: 'Test',
      totalQuestions: 5,
      easyPct: 30,
      mediumPct: 40,
      defaultMarks: 5,
    })).rejects.toThrow('Gemini API Key');
  });

  test('generateQuestionsAI throws when API returns error status', async () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    process.env.REACT_APP_GEMINI_API_KEY = 'test-key';

    global.fetch.mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => 'Rate limited',
    });

    const { generateQuestionsAI } = require('../syllabusAI.utils');

    await expect(generateQuestionsAI({
      syllabusText: 'test',
      subject: 'Math',
      unit: 'Algebra',
      department: 'CSE',
      semester: '3',
      teacherName: 'Test',
      totalQuestions: 5,
      easyPct: 30,
      mediumPct: 40,
      defaultMarks: 5,
    })).rejects.toThrow('API Error 429');

    delete process.env.REACT_APP_GEMINI_API_KEY;
  });

  test('extractTextFromFile works offline (local file processing)', async () => {
    const { extractTextFromFile } = require('../syllabusAI.utils');

    // TXT file works entirely offline
    const txtFile = new File(['Hello World Content'], 'syllabus.txt', { type: 'text/plain' });
    const result = await extractTextFromFile(txtFile);
    expect(result).toBe('Hello World Content');
  });

  test('extractTextFromFile rejects unsupported file types', async () => {
    const { extractTextFromFile } = require('../syllabusAI.utils');

    const badFile = new File(['data'], 'file.xyz', { type: 'application/octet-stream' });
    await expect(extractTextFromFile(badFile)).rejects.toThrow('Unsupported file type');
  });
});
