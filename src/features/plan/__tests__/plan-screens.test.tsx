import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

// Each render gets a fresh, real (in-memory) database with the app's migrations.
const openPlan = () => renderRouter('./src/app', { initialUrl: '/plan' });

async function addTask(title: string, when?: 'Today' | 'Tomorrow') {
  await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
  expect(screen).toHavePathname('/task/new');
  await fireEvent.changeText(screen.getByLabelText('Title'), title);
  if (when) await fireEvent.press(screen.getByRole('radio', { name: when }));
  await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
  expect(screen).toHavePathname('/plan');
}

describe('Plan screens', () => {
  it('starts empty and adds a task for today', async () => {
    await openPlan();
    expect(screen.getByRole('header', { name: 'Nothing planned yet' })).toBeOnTheScreen();
    await addTask('Pay the internet bill', 'Today');
    expect(
      screen.getByRole('checkbox', { name: 'Mark Pay the internet bill done' }),
    ).not.toBeChecked();
    expect(screen.getByRole('header', { name: /^Today/ })).toBeOnTheScreen();
  });

  it('refuses a task without a title', async () => {
    await openPlan();
    await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByText('Give it a title.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/task/new');
  });

  it('ticking a task moves it to Completed, and unticking brings it back', async () => {
    await openPlan();
    await addTask('Call mum', 'Today');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Call mum done' }));
    expect(screen.queryByRole('checkbox', { name: /Call mum/ })).toBeNull();
    expect(screen.getByRole('header', { name: 'Nothing planned yet' })).not.toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Completed tasks' }));
    expect(screen).toHavePathname('/plan/completed');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Call mum not done' }));
    expect(screen.getByRole('header', { name: 'Nothing completed yet' })).toBeOnTheScreen();
  });

  it('shows future and undated tasks in Upcoming', async () => {
    await openPlan();
    await addTask('Renew licence', 'Tomorrow');
    await addTask('Someday: learn guitar');
    expect(screen.getByRole('header', { name: 'Nothing due today' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('tab', { name: 'Upcoming' }));
    expect(screen.getByRole('header', { name: /^Tomorrow/ })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: /^Anytime/ })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mark Renew licence done' })).toBeOnTheScreen();
  });

  it('opens a task to view, ticks a step there, and edits it behind the pen', async () => {
    await openPlan();
    await addTask('Plan trip', 'Today');
    await fireEvent.press(screen.getByRole('button', { name: /^Plan trip/ }));
    expect(screen.getByRole('header', { name: 'Plan trip' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mark done' })).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Add a step'), 'Book bus');
    await fireEvent(screen.getByLabelText('Add a step'), 'submitEditing');
    expect(screen.getByRole('checkbox', { name: 'Book bus' })).not.toBeChecked();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit task' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Plan Pokhara trip');
    await fireEvent.press(screen.getByRole('radio', { name: 'High' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByRole('header', { name: 'Plan Pokhara trip' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Priority: High priority')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Mark done' }));
    expect(screen).toHavePathname('/plan');
  });

  it('finds tasks by search', async () => {
    await openPlan();
    await addTask('Buy rice', 'Today');
    await addTask('Water plants', 'Today');
    await fireEvent.press(screen.getByRole('button', { name: 'Search tasks' }));
    await fireEvent.changeText(screen.getByLabelText('Search'), 'rice');
    expect(screen.getByText('1 task')).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mark Buy rice done' })).toBeOnTheScreen();
  });
});
