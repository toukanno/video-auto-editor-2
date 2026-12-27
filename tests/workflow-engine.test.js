import { describe, expect, it, vi, beforeEach } from 'vitest';

const { WorkflowEngine, WORKFLOW_STEPS } = require('../app/modules/workflow-engine/index.js');

describe('WorkflowEngine', () => {
  describe('WORKFLOW_STEPS', () => {
    it('has 7 steps', () => {
      expect(WORKFLOW_STEPS).toHaveLength(7);
    });

    it('steps are in correct order', () => {
      const ids = WORKFLOW_STEPS.map((s) => s.id);
      expect(ids).toEqual([
        'script_generation',
        'scene_planning',
        'image_generation',
        'voice_generation',
        'subtitle_generation',
        'video_rendering',
        'metadata_generation',
      ]);
    });

    it('each step has id, name, and order', () => {
      for (const step of WORKFLOW_STEPS) {
        expect(step.id).toBeTruthy();
        expect(step.name).toBeTruthy();
        expect(typeof step.order).toBe('number');
      }
    });
  });

  describe('getSteps', () => {
    it('returns WORKFLOW_STEPS', () => {
      expect(WorkflowEngine.getSteps()).toBe(WORKFLOW_STEPS);
    });
  });

  describe('getStatus', () => {
    it('returns null when no workflow is active', () => {
      const engine = new WorkflowEngine({});
      expect(engine.getStatus('unknown-id')).toBeNull();
    });
  });

  describe('_calculateProgress', () => {
    it('returns 0 for null workflow', () => {
      const engine = new WorkflowEngine({});
      expect(engine._calculateProgress(null)).toBe(0);
    });

    it('returns 0 when no steps are completed', () => {
      const engine = new WorkflowEngine({});
      const workflow = {
        steps: WORKFLOW_STEPS.map((s) => ({ ...s, status: 'pending' })),
      };
      expect(engine._calculateProgress(workflow)).toBe(0);
    });

    it('calculates correct percentage', () => {
      const engine = new WorkflowEngine({});
      const workflow = {
        steps: WORKFLOW_STEPS.map((s, i) => ({
          ...s,
          status: i < 3 ? 'completed' : 'pending',
        })),
      };
      // 3/7 = 42.857... rounds to 43
      expect(engine._calculateProgress(workflow)).toBe(43);
    });

    it('returns 100 when all steps are completed', () => {
      const engine = new WorkflowEngine({});
      const workflow = {
        steps: WORKFLOW_STEPS.map((s) => ({ ...s, status: 'completed' })),
      };
      expect(engine._calculateProgress(workflow)).toBe(100);
    });
  });

  describe('startWorkflow', () => {
    it('throws when project is not found', async () => {
      const modules = {
        projectRepo: { get: vi.fn().mockReturnValue(null) },
      };
      const engine = new WorkflowEngine(modules);
      await expect(engine.startWorkflow('missing-id')).rejects.toThrow('Project not found: missing-id');
    });

    it('initializes workflow state and updates project status', async () => {
      const mockUpdate = vi.fn();
      const modules = {
        projectRepo: {
          get: vi.fn().mockReturnValue({ id: 'p1', theme: 'Test' }),
          update: mockUpdate,
          updateScript: vi.fn(),
          getScript: vi.fn().mockReturnValue({ scenes: [] }),
          saveScenes: vi.fn(),
          getScenes: vi.fn().mockReturnValue([]),
        },
        scriptGen: { generate: vi.fn().mockResolvedValue({}), generateYouTubeMeta: vi.fn().mockResolvedValue({}) },
        scenePlanner: { splitScenes: vi.fn().mockReturnValue([]) },
        imageGen: { storagePath: '/tmp' },
        voiceGen: { generate: vi.fn() },
        subtitleGen: { generateSRT: vi.fn() },
        videoGen: { render: vi.fn().mockResolvedValue({ outputPath: '/out.mp4' }) },
      };
      const engine = new WorkflowEngine(modules);

      const workflow = await engine.startWorkflow('p1');
      expect(workflow.projectId).toBe('p1');
      expect(workflow.status).toBe('running');
      expect(workflow.steps).toHaveLength(7);
      expect(mockUpdate).toHaveBeenCalledWith('p1', { status: 'processing' });
    });
  });

  describe('_executeWorkflow (full pipeline with mocks)', () => {
    it('runs all steps and marks workflow completed', async () => {
      const events = [];
      const modules = {
        projectRepo: {
          get: vi.fn().mockReturnValue({ id: 'p1', theme: 'Test' }),
          update: vi.fn(),
          updateScript: vi.fn(),
          getScript: vi.fn().mockReturnValue({ scenes: [] }),
          saveScenes: vi.fn(),
          getScenes: vi.fn().mockReturnValue([]),
        },
        scriptGen: { generate: vi.fn().mockResolvedValue({}), generateYouTubeMeta: vi.fn().mockResolvedValue({}) },
        scenePlanner: { splitScenes: vi.fn().mockReturnValue([]) },
        imageGen: { storagePath: '/tmp' },
        voiceGen: { generate: vi.fn() },
        subtitleGen: { generateSRT: vi.fn() },
        videoGen: { render: vi.fn().mockResolvedValue({ outputPath: '/out.mp4' }) },
      };
      const engine = new WorkflowEngine(modules);

      // Start workflow to set up state
      const workflow = await engine.startWorkflow('p1');

      // Wait for the async _executeWorkflow to complete
      // The workflow runs asynchronously via .catch(), give it time
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Verify all module methods were called
      expect(modules.scriptGen.generate).toHaveBeenCalled();
      expect(modules.scenePlanner.splitScenes).toHaveBeenCalled();
      expect(modules.subtitleGen.generateSRT).toHaveBeenCalled();
      expect(modules.videoGen.render).toHaveBeenCalled();
      expect(modules.scriptGen.generateYouTubeMeta).toHaveBeenCalled();

      // Workflow should be cleaned up after completion
      expect(engine.getStatus('p1')).toBeNull();

      // Project status should be set to ready_for_review
      expect(modules.projectRepo.update).toHaveBeenCalledWith('p1', { status: 'ready_for_review' });
    });

    it('stops on failure and sets failed status', async () => {
      const modules = {
        projectRepo: {
          get: vi.fn().mockReturnValue({ id: 'p1', theme: 'Test' }),
          update: vi.fn(),
          updateScript: vi.fn(),
        },
        scriptGen: { generate: vi.fn().mockRejectedValue(new Error('API error')) },
      };
      const engine = new WorkflowEngine(modules);

      const errorEvents = [];
      engine.on('error', (e) => errorEvents.push(e));

      await engine.startWorkflow('p1');
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(errorEvents).toHaveLength(1);
      expect(errorEvents[0].error).toBe('API error');
      expect(errorEvents[0].step).toBe('script_generation');

      expect(modules.projectRepo.update).toHaveBeenCalledWith('p1', {
        status: 'failed',
        failedStep: 'script_generation',
      });
    });
  });

  describe('retryStep', () => {
    const flush = () => new Promise((resolve) => setTimeout(resolve, 50));

    function createModules(overrides = {}) {
      const project = { id: 'p1', theme: 'Test', status: 'draft', failedStep: null };
      return {
        project,
        projectRepo: {
          get: vi.fn(() => project),
          update: vi.fn((_id, data) => Object.assign(project, data)),
          updateScript: vi.fn(),
          getScript: vi.fn().mockReturnValue({ scenes: [] }),
          saveScenes: vi.fn(),
          getScenes: vi.fn().mockReturnValue([]),
        },
        scriptGen: {
          generate: vi.fn().mockResolvedValue({}),
          generateYouTubeMeta: vi.fn().mockResolvedValue({}),
        },
        scenePlanner: { splitScenes: vi.fn().mockReturnValue([]) },
        imageGen: { storagePath: '/tmp' },
        voiceGen: { generate: vi.fn() },
        subtitleGen: { generateSRT: vi.fn() },
        videoGen: { render: vi.fn().mockResolvedValue({ outputPath: '/out.mp4' }) },
        ...overrides,
      };
    }

    it('throws when there is no workflow and the project has not failed', async () => {
      const modules = createModules();
      const engine = new WorkflowEngine(modules);
      await expect(engine.retryStep('p1', 'video_rendering')).rejects.toThrow('No active workflow found');
    });

    it('reruns the failed step, continues to the end and cleans up', async () => {
      const modules = createModules();
      modules.videoGen.render = vi
        .fn()
        .mockRejectedValueOnce(new Error('ffmpeg missing'))
        .mockResolvedValue({ outputPath: '/out.mp4' });
      const engine = new WorkflowEngine(modules);
      const errors = [];
      const progress = [];
      engine.on('error', (e) => errors.push(e));
      engine.on('progress', (e) => progress.push(e));

      await engine.startWorkflow('p1');
      await flush();

      expect(errors).toHaveLength(1);
      expect(engine.getStatus('p1').status).toBe('failed');
      expect(modules.project.failedStep).toBe('video_rendering');

      await engine.retryStep('p1', 'video_rendering');

      // Earlier steps are not repeated
      expect(modules.scriptGen.generate).toHaveBeenCalledTimes(1);
      expect(modules.videoGen.render).toHaveBeenCalledTimes(2);
      expect(modules.scriptGen.generateYouTubeMeta).toHaveBeenCalledTimes(1);

      expect(modules.project.status).toBe('ready_for_review');
      expect(modules.project.failedStep).toBeNull();
      expect(engine.getStatus('p1')).toBeNull();
      expect(progress.at(-1)).toMatchObject({ step: 'complete', overallProgress: 100 });
    });

    it('reports the step that actually failed when a later step breaks', async () => {
      const modules = createModules();
      modules.videoGen.render = vi
        .fn()
        .mockRejectedValueOnce(new Error('ffmpeg missing'))
        .mockResolvedValue({ outputPath: '/out.mp4' });
      modules.scriptGen.generateYouTubeMeta = vi.fn().mockRejectedValue(new Error('quota exceeded'));
      const engine = new WorkflowEngine(modules);
      const errors = [];
      engine.on('error', (e) => errors.push(e));

      await engine.startWorkflow('p1');
      await flush();
      await engine.retryStep('p1', 'video_rendering');

      expect(errors.at(-1)).toMatchObject({ step: 'metadata_generation', error: 'quota exceeded' });

      const status = engine.getStatus('p1');
      expect(status.status).toBe('failed');
      expect(status.steps.find((s) => s.id === 'video_rendering').status).toBe('completed');
      expect(status.steps.find((s) => s.id === 'metadata_generation').status).toBe('failed');
      expect(modules.project).toMatchObject({ status: 'failed', failedStep: 'metadata_generation' });
    });

    it('restores a failed workflow from the project record after a restart', async () => {
      const modules = createModules();
      Object.assign(modules.project, { status: 'failed', failedStep: 'video_rendering' });
      const engine = new WorkflowEngine(modules); // fresh engine: nothing in memory

      await engine.retryStep('p1', 'video_rendering');

      expect(modules.scriptGen.generate).not.toHaveBeenCalled();
      expect(modules.subtitleGen.generateSRT).not.toHaveBeenCalled();
      expect(modules.videoGen.render).toHaveBeenCalledTimes(1);
      expect(modules.scriptGen.generateYouTubeMeta).toHaveBeenCalledTimes(1);
      expect(modules.project.status).toBe('ready_for_review');
    });

    it('refuses to skip past the step that failed', async () => {
      const modules = createModules();
      Object.assign(modules.project, { status: 'failed', failedStep: 'voice_generation' });
      const engine = new WorkflowEngine(modules);

      await expect(engine.retryStep('p1', 'video_rendering')).rejects.toThrow(
        'Step video_rendering cannot run before voice_generation succeeds'
      );
      expect(modules.videoGen.render).not.toHaveBeenCalled();
      expect(modules.project.status).toBe('failed');
    });

    it('rejects an unknown step', async () => {
      const modules = createModules();
      Object.assign(modules.project, { status: 'failed', failedStep: 'video_rendering' });
      const engine = new WorkflowEngine(modules);
      await expect(engine.retryStep('p1', 'nope')).rejects.toThrow('Step not found: nope');
    });

    it('rejects a retry while the workflow is still running', async () => {
      let release;
      const modules = createModules();
      modules.scriptGen.generate = vi.fn(() => new Promise((resolve) => (release = resolve)));
      const engine = new WorkflowEngine(modules);

      await engine.startWorkflow('p1');
      await expect(engine.retryStep('p1', 'script_generation')).rejects.toThrow('Workflow is already running');

      release({});
      await flush();
      expect(modules.scriptGen.generate).toHaveBeenCalledTimes(1);
    });
  });

  describe('failure handling', () => {
    it('persists the failure even when nobody listens for error events', async () => {
      const update = vi.fn();
      const engine = new WorkflowEngine({
        projectRepo: { get: vi.fn().mockReturnValue({ id: 'p1', theme: 'Test' }), update },
        scriptGen: { generate: vi.fn().mockRejectedValue(new Error('API error')) },
      });

      await engine.startWorkflow('p1');
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(update).toHaveBeenCalledWith('p1', { status: 'failed', failedStep: 'script_generation' });
      expect(engine.getStatus('p1').status).toBe('failed');
    });
  });

  describe('_executeStep', () => {
    it('throws for unknown step', async () => {
      const modules = {
        projectRepo: { get: vi.fn().mockReturnValue({ id: 'p1' }) },
      };
      const engine = new WorkflowEngine(modules);
      await expect(engine._executeStep('p1', 'unknown_step')).rejects.toThrow('Unknown step: unknown_step');
    });
  });
});
