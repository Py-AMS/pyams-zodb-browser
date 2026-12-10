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

# Hatch metadata hook of the `pyams_zodb_browser` distribution: the `dev` extra requires
# the `pyams_zodb_browser_dev` distribution (unminified development build of the MyAMS
# extension, see `packaging/dev`) of the same version, computed from Git tags.

from hatchling.metadata.plugin.interface import MetadataHookInterface


class CustomMetadataHook(MetadataHookInterface):
    """Optional dependencies, including the `dev` extra pinned to the package version"""

    def update(self, metadata):
        extras = {
            name: list(requirements)
            for name, requirements in self.config.get('optional-dependencies', {}).items()
        }
        extras['dev'] = [f"pyams_zodb_browser_dev == {metadata['version']}"]
        metadata['optional-dependencies'] = extras
