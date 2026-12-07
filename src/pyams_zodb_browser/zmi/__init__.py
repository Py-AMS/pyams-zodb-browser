#
# Copyright (c) 2015-2020 Thierry Florac <tflorac AT ulthar.net>
# All Rights Reserved.
#
# This software is subject to the provisions of the Zope Public License,
# Version 2.1 (ZPL).  A copy of the ZPL should accompany this distribution.
# THIS SOFTWARE IS PROVIDED "AS IS" AND ANY AND ALL EXPRESS OR IMPLIED
# WARRANTIES ARE DISCLAIMED, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
# WARRANTIES OF TITLE, MERCHANTABILITY, AGAINST INFRINGEMENT, AND FITNESS
# FOR A PARTICULAR PURPOSE.
#

"""PyAMS_*** module

"""

from importlib.metadata import version
from importlib.resources import files

from fanstatic import Library

from myams_js import build_resource
from myams_js.component import BaseComponentRegistration
from myams_js.interfaces import IComponentRegistration
from pyams_utils.registry import utility_config

__docformat__ = 'restructuredtext'


pkg_dir = str(files(__package__) / 'resources')

library = Library('pyams_zodb_browser', pkg_dir)


package_version = version('pyams_zodb_browser')

# Development build (`dev/`) is provided by the `pyams_zodb_browser[dev]` extra: without
# it, the production build is used in every mode.
zodbbrowser = build_resource('dev/remoteEntry.js',
                             minified='prod/remoteEntry.js',
                             library=library,
                             bottom=False,
                             defer=True)


@utility_config(name='pyams.zodbbrowser',
                provides=IComponentRegistration)
class ZODBBrowserRegistration(BaseComponentRegistration):
    """ZODB browser registration utility"""
    
    name = '@pyams/zodbbrowser'
    resource = zodbbrowser
    
    components = {
        './ZODBBrowser': 'pyams.zodbbrowser'
    }
