import { config } from 'lo/eslint';

// Note: Flat config (v9+)
export default [
    ...config,
    // Note: Base adapter methods keep unused params to document their signatures
    {
        files: ['lib/adapters/base.js'],
        rules: {
            'no-unused-vars': [1, { 'args': 'none' }]
        }
    }
];
