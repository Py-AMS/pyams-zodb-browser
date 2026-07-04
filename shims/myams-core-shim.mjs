/**
 * Shim complet pour @myams/core — résolu depuis window.__myams_shared__ fourni par le host.
 *
 * Ce fichier est utilisé par les extensions (internes ou externes à MyAMS) pour accéder
 * à tous les composants et systèmes du core sans les rebundler.
 *
 * Usage dans vite.config.ts de l'extension :
 *   { find: /^@myams\/core$/, replacement: '/path/to/myams-core-shim.mjs' }
 * (note: ce shim doit être aliasé sur un sous-chemin, pas sur '@myams/core' exact
 *  qui est externalisé par rollup — voir documentation)
 */
const shared = window.__myams_shared__;

// ─── React & librairies ───────────────────────────────────────────────────────
export const React = shared.React;
export const ReactDOM = shared.ReactDOM;
export const ReactDOMClient = shared.ReactDOMClient;
export const ReactI18next = shared.ReactI18next;
export const i18next = shared.i18next;

// ─── Systems ──────────────────────────────────────────────────────────────────
export const EventBus = shared.EventBus;
export const ApiClient = shared.ApiClient;
export const ConfigLoader = shared.ConfigLoader;
export const ThemeManager = shared.ThemeManager;
export const DynamicRenderer = shared.DynamicRenderer;
export const ComponentRegistry = shared.ComponentRegistry;
export const ExtensionLoader = shared.ExtensionLoader;
export const NavigationHandler = shared.NavigationHandler;
export const registerComponent = shared.registerComponent;

// ─── Common components ────────────────────────────────────────────────────────
export const Icon = shared.Icon;
export const Tooltip = shared.Tooltip;
export const Alert = shared.Alert;
export const Button = shared.Button;
export const ButtonGroup = shared.ButtonGroup;
export const Card = shared.Card;
export const HTML = shared.HTML;
export const Frame = shared.Frame;
export const Loading = shared.Loading;
export const Text = shared.Text;
export const renderIconToHtml = shared.renderIconToHtml;

// ─── Form components ──────────────────────────────────────────────────────────
export const DynamicForm = shared.DynamicForm;
export const FormField = shared.FormField;
export const FormFieldset = shared.FormFieldset;
export const FormTabs = shared.FormTabs;
export const FormContent = shared.FormContent;
export const validateField = shared.validateField;
export const validateForm = shared.validateForm;
// Form fields
export const TextField = shared.TextField;
export const NumberField = shared.NumberField;
export const FloatField = shared.FloatField;
export const PasswordField = shared.PasswordField;
export const EmailField = shared.EmailField;
export const UrlField = shared.UrlField;
export const PhoneField = shared.PhoneField;
export const SelectField = shared.SelectField;
export const CheckboxField = shared.CheckboxField;
export const RadioField = shared.RadioField;
export const FileField = shared.FileField;
export const DateOnlyField = shared.DateOnlyField;
export const TimeOnlyField = shared.TimeOnlyField;
export const DateTimeField = shared.DateTimeField;

// ─── Layout components ────────────────────────────────────────────────────────
export const ModalContainer = shared.ModalContainer;
export const ToastContainer = shared.ToastContainer;
export const ContentContainer = shared.ContentContainer;
