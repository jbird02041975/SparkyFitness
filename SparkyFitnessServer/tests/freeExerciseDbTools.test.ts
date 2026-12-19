import { vi, beforeEach, describe, expect, it } from 'vitest';
import { buildExerciseTools } from '../ai/tools/exerciseTools.js';
import exerciseService from '../services/exerciseService.js';
import externalProviderRepository from '../models/externalProviderRepository.js';
import { toolOpts } from './helpers/toolExecutionOptions.js';

vi.mock('../services/exerciseService', () => ({
  default: {
    searchExternalExercises: vi.fn(),
    addFreeExerciseDBExerciseToUserExercises: vi.fn(),
  },
}));
vi.mock('../models/externalProviderRepository', () => ({
  default: { getActiveProvidersByTypes: vi.fn() },
}));
vi.mock('../config/logging', () => ({ log: vi.fn() }));

const hit = (n: number) => ({
  id: `Barbell_Squat_${n}`,
  name: `Barbell Squat ${n}`,
  category: 'strength',
  level: 'beginner',
  equipment: ['barbell'],
  primary_muscles: ['quadriceps'],
});

let tools: ReturnType<typeof buildExerciseTools>;

beforeEach(() => {
  vi.clearAllMocks();
  tools = buildExerciseTools('user-1', 'UTC');
});

describe('search_free_exercise_db', () => {
  it('searches the catalog through the user’s own provider row', async () => {
    vi.mocked(
      externalProviderRepository.getActiveProvidersByTypes
    ).mockResolvedValue([{ id: 'prov-1' }] as never);
    vi.mocked(exerciseService.searchExternalExercises).mockResolvedValue({
      items: [hit(1)],
      pagination: { page: 1, pageSize: 20, totalCount: 1, hasMore: false },
    } as never);

    const result = await tools.sparky_manage_exercise.execute!(
      {
        action: 'search_free_exercise_db',
        searchTerm: 'squat',
        equipment: 'barbell',
      },
      toolOpts
    );

    expect(result).toBe(
      '# Free Exercise DB: "squat"\n\n**Barbell Squat 1** (strength)\n  Muscles: quadriceps | Equipment: barbell | Level: beginner\n  ID (for import_free_exercise_db): Barbell_Squat_1\n\n---\nShowing 1 of 1 results.'
    );
    expect(
      externalProviderRepository.getActiveProvidersByTypes
    ).toHaveBeenCalledWith('user-1', ['free-exercise-db']);
    expect(exerciseService.searchExternalExercises).toHaveBeenCalledWith(
      'user-1',
      'squat',
      'prov-1',
      'free-exercise-db',
      ['barbell'],
      [],
      'en',
      1,
      20
    );
  });

  it('reads the exact window for an offset inside a page', async () => {
    vi.mocked(
      externalProviderRepository.getActiveProvidersByTypes
    ).mockResolvedValue([{ id: 'prov-1' }] as never);
    vi.mocked(exerciseService.searchExternalExercises)
      .mockResolvedValueOnce({
        items: [hit(1), hit(2)],
        pagination: { page: 1, pageSize: 2, totalCount: 3, hasMore: true },
      } as never)
      .mockResolvedValueOnce({
        items: [hit(3)],
        pagination: { page: 2, pageSize: 2, totalCount: 3, hasMore: false },
      } as never);

    const result = (await tools.sparky_manage_exercise.execute!(
      {
        action: 'search_free_exercise_db',
        searchTerm: 'squat',
        limit: 2,
        offset: 1,
      },
      toolOpts
    )) as string;

    expect(result).toContain('Barbell Squat 2');
    expect(result).toContain('Barbell Squat 3');
    expect(result).not.toContain('Barbell Squat 1**');
  });

  it('explains when the user has no Free Exercise DB provider', async () => {
    vi.mocked(
      externalProviderRepository.getActiveProvidersByTypes
    ).mockResolvedValue([]);

    const result = await tools.sparky_manage_exercise.execute!(
      { action: 'search_free_exercise_db', searchTerm: 'squat' },
      toolOpts
    );

    expect(result).toContain('No active "free-exercise-db" provider');
    expect(exerciseService.searchExternalExercises).not.toHaveBeenCalled();
  });
});

describe('import_free_exercise_db', () => {
  it('imports the sheet and returns the new exercise id', async () => {
    vi.mocked(
      exerciseService.addFreeExerciseDBExerciseToUserExercises
    ).mockResolvedValue({ id: 'ex-1', name: 'Barbell Squat' } as never);

    const result = await tools.sparky_manage_exercise.execute!(
      { free_exercise_db_id: 'Barbell_Squat' },
      toolOpts
    );

    expect(result).toContain('"Barbell Squat" imported from Free Exercise DB');
    expect(result).toContain('exercise ID: ex-1');
    expect(
      exerciseService.addFreeExerciseDBExerciseToUserExercises
    ).toHaveBeenCalledWith('user-1', 'Barbell_Squat');
  });

  it('refuses an id that is not a catalog id', async () => {
    const result = await tools.sparky_manage_exercise.execute!(
      { action: 'import_free_exercise_db', free_exercise_db_id: '../etc' },
      toolOpts
    );

    expect(String(result)).toContain('Error [VALIDATION]');
    expect(
      exerciseService.addFreeExerciseDBExerciseToUserExercises
    ).not.toHaveBeenCalled();
  });
});
