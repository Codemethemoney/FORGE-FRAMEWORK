<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Todo App</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background-color: #f5f7fa;
            color: #333;
            line-height: 1.6;
        }

        .container {
            max-width: 600px;
            margin: 2rem auto;
            padding: 0 1rem;
        }

        .header {
            text-align: center;
            margin-bottom: 2rem;
        }

        .header h1 {
            color: #2c3e50;
            font-size: 2.5rem;
            margin-bottom: 0.5rem;
        }

        .input-section {
            background: white;
            padding: 1.5rem;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
            margin-bottom: 2rem;
        }

        .input-group {
            display: flex;
            gap: 0.5rem;
        }

        .todo-input {
            flex: 1;
            padding: 0.75rem;
            border: 2px solid #e1e8ed;
            border-radius: 5px;
            font-size: 1rem;
            transition: border-color 0.3s ease;
        }

        .todo-input:focus {
            outline: none;
            border-color: #3498db;
        }

        .add-btn {
            background: #3498db;
            color: white;
            border: none;
            padding: 0.75rem 1.5rem;
            border-radius: 5px;
            cursor: pointer;
            font-size: 1rem;
            transition: background-color 0.3s ease;
        }

        .add-btn:hover {
            background: #2980b9;
        }

        .add-btn:disabled {
            background: #bdc3c7;
            cursor: not-allowed;
        }

        .filters {
            background: white;
            padding: 1rem;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
            margin-bottom: 1rem;
            text-align: center;
        }

        .filter-btn {
            background: #ecf0f1;
            border: none;
            padding: 0.5rem 1rem;
            margin: 0 0.25rem;
            border-radius: 20px;
            cursor: pointer;
            transition: all 0.3s ease;
        }

        .filter-btn.active {
            background: #3498db;
            color: white;
        }

        .todo-list {
            background: white;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
            overflow: hidden;
        }

        .todo-item {
            display: flex;
            align-items: center;
            padding: 1rem;
            border-bottom: 1px solid #ecf0f1;
            transition: background-color 0.3s ease;
        }

        .todo-item:last-child {
            border-bottom: none;
        }

        .todo-item:hover {
            background-color: #f8f9fa;
        }

        .todo-checkbox {
            margin-right: 1rem;
            transform: scale(1.2);
            cursor: pointer;
        }

        .todo-text {
            flex: 1;
            font-size: 1rem;
            transition: all 0.3s ease;
        }

        .todo-text.completed {
            text-decoration: line-through;
            color: #95a5a6;
        }

        .delete-btn {
            background: #e74c3c;
            color: white;
            border: none;
            padding: 0.5rem 0.75rem;
            border-radius: 5px;
            cursor: pointer;
            font-size: 0.9rem;
            transition: background-color 0.3s ease;
        }

        .delete-btn:hover {
            background: #c0392b;
        }

        .empty-state {
            text-align: center;
            padding: 2rem;
            color: #95a5a6;
            font-style: italic;
        }

        .stats {
            background: white;
            padding: 1rem;
            border-radius: 10px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
            margin-top: 1rem;
            text-align: center;
            font-size: 0.9rem;
            color: #7f8c8d;
        }

        @media (max-width: 600px) {
            .input-group {
                flex-direction: column;
            }
            
            .todo-item {
                padding: 0.75rem;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <header class="header">
            <h1>Todo App</h1>
        </header>

        <section class="input-section">
            <div class="input-group">
                <input type="text" id="todoInput" class="todo-input" placeholder="Enter a new task..." maxlength="200">
                <button id="addBtn" class="add-btn">Add Task</button>
            </div>
        </section>

        <section class="filters">
            <button class="filter-btn active" data-filter="all">All</button>
            <button class="filter-btn" data-filter="active">Active</button>
            <button class="filter-btn" data-filter="completed">Completed</button>
        </section>

        <main class="todo-list" id="todoList">
            <div class="empty-state" id="emptyState">No tasks yet. Add one above!</div>
        </main>

        <footer class="stats" id="stats">
            <span id="totalTasks">0</span> total tasks, 
            <span id="completedTasks">0</span> completed, 
            <span id="activeTasks">0</span> remaining
        </footer>
    </div>

    <script>
        /**
         * Todo Application - Functional Programming Approach
         * Manages a list of todo items with CRUD operations and filtering
         */

        // Application State
        let appState = {
            todos: [],
            currentFilter: 'all',
            nextId: 1
        };

        // DOM Elements
        const elements = {
            todoInput: document.getElementById('todoInput'),
            addBtn: document.getElementById('addBtn'),
            todoList: document.getElementById('todoList'),
            emptyState: document.getElementById('emptyState'),
            filterBtns: document.querySelectorAll('.filter-btn'),
            stats: {
                total: document.getElementById('totalTasks'),
                completed: document.getElementById('completedTasks'),
                active: document.getElementById('activeTasks')
            }
        };

        // Pure Functions for State Management

        /**
         * Creates a new todo item
         * @param {string} text - The todo text
         * @param {number} id - Unique identifier
         * @returns {Object} Todo item object
         */
        const createTodo = (text, id) => ({
            id,
            text: text.trim(),
            completed: false,
            createdAt: new Date().toISOString()
        });

        /**
         * Adds a new todo to the state
         * @param {Array} todos - Current todos array
         * @param {string} text - Todo text
         * @param {number} nextId - Next available ID
         * @returns {Object} New state object
         */
        const addTodo = (todos, text, nextId) => {
            const trimmedText = text.trim();
            if (!trimmedText || trimmedText.length > 200) {
                return { todos, nextId };
            }
            
            const newTodo = createTodo(trimmedText, nextId);
            return {
                todos: [...todos, newTodo],
                nextId: nextId + 1
            };
        };

        /**
         * Removes a todo from the state
         * @param {Array} todos - Current todos array
         * @param {number} id - Todo ID to remove
         * @returns {Array} New todos array
         */
        const removeTodo = (todos, id) => 
            todos.filter(todo => todo.id !== id);

        /**
         * Toggles the completion status of a todo
         * @param {Array} todos - Current todos array
         * @param {number} id - Todo ID to toggle
         * @returns {Array} New todos array
         */
        const toggleTodo = (todos, id) =>
            todos.map(todo =>
                todo.id === id
                    ? { ...todo, completed: !todo.completed }
                    : todo
            );

        /**
         * Filters todos based on completion status
         * @param {Array} todos - Todos array to filter
         * @param {string} filter - Filter type ('all', 'active', 'completed')
         * @returns {Array} Filtered todos array
         */
        const filterTodos = (todos, filter) => {
            switch (filter) {
                case 'active':
                    return todos.filter(todo => !todo.completed);
                case 'completed':
                    return todos.filter(todo => todo.completed);
                default:
                    return todos;
            }
        };

        /**
         * Calculates statistics for todos
         * @param {Array} todos - Todos array
         * @returns {Object} Statistics object
         */
        const calculateStats = (todos) => ({
            total: todos.length,
            completed: todos.filter(todo => todo.completed).length,
            active: todos.filter(todo => !todo.completed).length
        });

        // Local Storage Functions

        /**
         * Saves state to localStorage
         * @param {Object} state - Application state to save
         */
        const saveToStorage = (state) => {
            try {
                localStorage.setItem('todoApp', JSON.stringify({
                    todos: state.todos,
                    nextId: state.nextId
                }));
            } catch (error) {
                console.warn('Failed to save to localStorage:', error);
            }
        };

        /**
         * Loads state from localStorage
         * @returns {Object} Loaded state or default state
         */
        const loadFromStorage = () => {
            try {
                const saved = localStorage.getItem('todoApp');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    return {
                        todos: Array.isArray(parsed.todos) ? parsed.todos : [],
                        currentFilter: 'all',
                        nextId: typeof parsed.nextId === 'number' ? parsed.nextId : 1
                    };
                }
            } catch (error) {
                console.warn('Failed to load from localStorage:', error);
            }
            return { todos: [], currentFilter: 'all', nextId: 1 };
        };

        // DOM Manipulation Functions

        /**
         * Creates a todo item DOM element
         * @param {Object} todo - Todo item object
         * @returns {HTMLElement} Todo item DOM element
         */
        const createTodoElement = (todo) => {
            const todoItem = document.createElement('div');
            todoItem.className = 'todo-item';
            todoItem.dataset.id = todo.id;

            todoItem.innerHTML = `
                <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''}>
                <span class="todo-text ${todo.completed ? 'completed' : ''}">${escapeHtml(todo.text)}</span>
                <button class="delete-btn">Delete</button>
            `;

            return todoItem;
        };

        /**
         * Escapes HTML characters to prevent XSS
         * @param {string} text - Text to escape
         * @returns {string} Escaped text
         */
        const escapeHtml = (text) => {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        };

        /**
         * Renders the todo list to the DOM
         * @param {Array} todos - Todos to render
         */
        const renderTodos = (todos) => {
            const filteredTodos = filterTodos(todos, appState.currentFilter);
            
            // Clear existing todos
            elements.todoList.innerHTML = '';
            
            if (filteredTodos.length === 0) {
                const emptyMessage = appState.currentFilter === 'all' 
                    ? 'No tasks yet. Add one above!'
                    : `No ${appState.currentFilter} tasks.`;
                elements.todoList.innerHTML = `<div class="empty-state">${emptyMessage}</div>`;
                return;
            }

            // Render each todo
            filteredTodos.forEach(todo => {
                const todoElement = createTodoElement(todo);
                elements.todoList.appendChild(todoElement);
            });
        };

        /**
         * Updates the statistics display
         * @param {Array} todos - Todos array
         */
        const renderStats = (todos) => {
            const stats = calculateStats(todos);
            elements.stats.total.textContent = stats.total;
            elements.stats.completed.textContent = stats.completed;
            elements.stats.active.textContent = stats.active;
        };

        /**
         * Updates the active filter button
         * @param {string} activeFilter - Currently active filter
         */
        const renderFilterButtons = (activeFilter) => {
            elements.filterBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.filter === activeFilter);
            });
        };

        /**
         * Updates the add button state based on input
         */
        const updateAddButtonState = () => {
            const inputValue = elements.todoInput.value.trim();
            elements.addBtn.disabled = !inputValue || inputValue.length > 200;
        };

        /**
         * Renders the entire application
         */
        const render = () => {
            renderTodos(appState.todos);
            renderStats(appState.todos);
            renderFilterButtons(appState.currentFilter);
            updateAddButtonState();
        };

        // Event Handlers

        /**
         * Handles adding a new todo
         */
        const handleAddTodo = () => {
            const text = elements.todoInput.value;
            const result = addTodo(appState.todos, text, appState.nextId);
            
            if (result.todos.length > appState.todos.length) {
                appState.todos = result.todos;
                appState.nextId = result.nextId;
                elements.todoInput.value = '';
                saveToStorage(appState);
                render();
            }
        };

        /**
         * Handles todo list click events (toggle and delete)
         * @param {Event} event - Click event
         */
        const handleTodoListClick = (event) => {
            const todoItem = event.target.closest('.todo-item');
            if (!todoItem) return;

            const todoId = parseInt(todoItem.dataset.id);

            if (event.target.classList.contains('todo-checkbox')) {
                // Toggle todo completion
                appState.todos = toggleTodo(appState.todos, todoId);
                saveToStorage(appState);
                render();
            } else if (event.target.classList.contains('delete-btn')) {
                // Delete todo with confirmation
                if (confirm('Are you sure you want to delete this task?')) {
                    appState.todos = removeTodo(appState.todos, todoId);
                    saveToStorage(appState);
                    render();
                }
            }
        };

        /**
         * Handles filter button clicks
         * @param {Event} event - Click event
         */
        const handleFilterClick = (event) => {
            if (!event.target.classList.contains('filter-btn')) return;
            
            const filter = event.target.dataset.filter;
            appState.currentFilter = filter;
            render();
        };

        /**
         * Handles input field changes
         */
        const handleInputChange = () => {
            updateAddButtonState();
        };

        /**
         * Handles keyboard events in the input field
         * @param {Event} event - Keyboard event
         */
        const handleKeyPress = (event) => {
            if (event.key === 'Enter' && !elements.addBtn.disabled) {
                handleAddTodo();
            }
        };

        // Application Initialization

        /**
         * Initializes event listeners
         */
        const initializeEventListeners = () => {
            elements.addBtn.addEventListener('click', handleAddTodo);
            elements.todoInput.addEventListener('input', handleInputChange);
            elements.todoInput.addEventListener('keypress', handleKeyPress);
            elements.todoList.addEventListener('click', handleTodoListClick);
            document.querySelector('.filters').addEventListener('click', handleFilterClick);

            // Handle browser back/forward navigation
            window.addEventListener('beforeunload', () => {
                saveToStorage(appState);
            });
        };

        /**
         * Initializes the application
         */
        const initializeApp = () => {
            // Load saved state
            appState = loadFromStorage();
            
            // Initialize event listeners
            initializeEventListeners();
            
            // Initial render
            render();
            
            // Focus input field
            elements.todoInput.focus();
            
            console.log('Todo App initialized successfully');
        };

        // Start the application when DOM is loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initializeApp);
        } else {
            initializeApp();
        }
    </script>
</body>
</html>