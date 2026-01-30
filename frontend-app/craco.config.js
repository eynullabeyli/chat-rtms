const path = require('path');
const { getLoader, loaderByName } = require('@craco/craco');

module.exports = {
    webpack: {
        alias: {
            '@shared': path.resolve(__dirname, '../shared'),
        },
        configure: (webpackConfig, { env, paths }) => {
            // Allow importing from outside of src
            const { isFound, match } = getLoader(
                webpackConfig,
                loaderByName('babel-loader')
            );

            if (isFound) {
                const include = Array.isArray(match.loader.include)
                    ? match.loader.include
                    : [match.loader.include];

                match.loader.include = include.concat[path.resolve(__dirname, '../shared')];
            }

            // Disable the ModuleScopePlugin which prevents importing outside src
            const scopePluginIndex = webpackConfig.resolve.plugins.findIndex(
                ({ constructor }) => constructor && constructor.name === 'ModuleScopePlugin'
            );

            if (scopePluginIndex !== -1) {
                webpackConfig.resolve.plugins.splice(scopePluginIndex, 1);
            }

            return webpackConfig;
        },
    },
};
