#
# Copyright (c) 2015-2026 Thierry Florac <tflorac AT ulthar.net>
# All Rights Reserved.
#
# This software is subject to the provisions of the Zope Public License,
# Version 2.1 (ZPL).  A copy of the ZPL should accompany this distribution.
# THIS SOFTWARE IS PROVIDED "AS IS" AND ANY AND ALL EXPRESS OR IMPLIED
# WARRANTIES ARE DISCLAIMED, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
# WARRANTIES OF TITLE, MERCHANTABILITY, AGAINST INFRINGEMENT, AND FITNESS
# FOR A PARTICULAR PURPOSE.
#

# Hatch hooks of the `pyams_zodb_browser_dev` distribution:
#   - the version is the one of the main `pyams_zodb_browser` package (its `pyproject.toml` or
#     Git tags, like hatch-vcs, in the repository, or the `PKG-INFO` file when building from the sdist);
#   - every file of the `dev/` build directory is added to the distribution, except
#     the source maps and the Module Federation types (same rules as the exclusions
#     of the main package).

import re
from pathlib import Path

from hatchling.builders.hooks.plugin.interface import BuildHookInterface
from hatchling.metadata.plugin.interface import MetadataHookInterface


PACKAGE_RESOURCES = 'pyams_zodb_browser/zmi/resources'
REPOSITORY_STATIC = Path('..', '..', 'src', *PACKAGE_RESOURCES.split('/'))
SDIST_STATIC = Path('resources')


def iter_dev_files(static_dir):
    """Relative paths of the development build files"""
    for path in sorted(static_dir.rglob('*')):
        if not path.is_file():
            continue
        rel = path.relative_to(static_dir)
        if 'dev' not in rel.parts[:-1]:
            continue
        if path.suffix == '.map' or any(part.startswith('@mf-types') for part in rel.parts):
            continue
        yield rel


class CustomMetadataHook(MetadataHookInterface):
    """Version shared with the main package"""

    def update(self, metadata):
        root = Path(self.root)
        main_root = (root / '..' / '..').resolve()
        main = main_root / 'pyproject.toml'
        version = None
        if main.is_file():
            match = re.search(r'^version\s*=\s*"([^"]+)"', main.read_text(encoding='utf-8'), re.M)
            if match is not None:
                version = match.group(1)
            else:
                # dynamic version of the main package (hatch-vcs): same computation from Git
                from setuptools_scm import get_version  # pylint: disable=import-outside-toplevel
                version = get_version(root=str(main_root))
        else:
            match = re.search(r'^Version:\s*(\S+)', (root / 'PKG-INFO').read_text(encoding='utf-8'), re.M)
            if match is not None:
                version = match.group(1)
        if not version:
            raise ValueError('Unable to find the pyams_zodb_browser version')
        metadata['version'] = version


class CustomBuildHook(BuildHookInterface):
    """Add development builds"""

    def initialize(self, version, build_data):
        root = Path(self.root)
        for static_dir in (root / REPOSITORY_STATIC, root / SDIST_STATIC):
            if static_dir.is_dir():
                break
        else:
            raise FileNotFoundError('Extension builds not found: run `npm run build` first')
        prefix = PACKAGE_RESOURCES if self.target_name == 'wheel' else SDIST_STATIC.as_posix()
        count = 0
        for rel in iter_dev_files(static_dir):
            build_data['force_include'][str((static_dir / rel).resolve())] = f'{prefix}/{rel.as_posix()}'
            count += 1
        if not count:
            raise FileNotFoundError('Extension development build not found: run `npm run build` first')
