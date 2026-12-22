import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

async function openProjects() {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await fireEvent.press(screen.getByRole('tab', { name: 'Projects' }));
}

describe('Project screens', () => {
  it('starts with an explanation of projects', async () => {
    await openProjects();
    expect(screen.getByRole('header', { name: 'No projects yet' })).toBeOnTheScreen();
  });

  it('creates a project, adds a task to it and tracks progress', async () => {
    await openProjects();
    await fireEvent.press(screen.getByRole('button', { name: 'New project' }));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Move flat');
    await fireEvent.press(screen.getByRole('button', { name: 'Create project' }));

    expect(screen.getByRole('header', { name: 'Move flat' })).toBeOnTheScreen();
    expect(screen.getByText('No tasks in this project yet.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Add a task' }));
    expect(screen.getByRole('radio', { name: 'Move flat' })).toBeChecked();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Book a van');
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));

    expect(screen.getByRole('progressbar', { name: '0 of 1 done' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Book a van done' }));
    expect(screen.getByRole('progressbar', { name: '1 of 1 done' })).toBeOnTheScreen();
  });

  it('refuses a project without a name', async () => {
    await openProjects();
    await fireEvent.press(screen.getByRole('button', { name: 'New project' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Create project' }));
    expect(screen.getByText('Give it a name.')).toBeOnTheScreen();
  });
});
