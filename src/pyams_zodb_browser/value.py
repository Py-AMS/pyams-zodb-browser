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

"""PyAMS_zodb_browser.value module

"""

import collections
import itertools
import logging
import re
from dataclasses import dataclass, asdict
from datetime import date, datetime, time
from functools import partial
from html import escape

from ZODB.utils import oid_repr, u64
from persistent import Persistent
from persistent.dict import PersistentDict
from persistent.list import PersistentList
from persistent.mapping import PersistentMapping
from zope.interface import Interface
from zope.interface.declarations import ProvidesClass

from pyams_utils.adapter import adapter_config
from pyams_utils.factory import factory_config, create_object
from pyams_zodb_browser.history import get_object_history
from pyams_zodb_browser.interfaces import IValueAction, IValueRenderer, IValueResult

# Persistent has a __repr__ now that shows the OID, but it's shown poorly
# (as a Python string full of backslash escapes) and includes lots of
# irrelevant details (in-memory object address, repr of the Connection object).
CLASSES_WITH_BAD_REPR = (object, Persistent)
try:
    from BTrees._base import Bucket, Set, Tree, TreeSet
except ImportError:
    pass
else:
    CLASSES_WITH_BAD_REPR += (Bucket, Set, Tree, TreeSet)


__docformat__ = 'restructuredtext'


log = logging.getLogger(__name__)


MAX_CACHE_SIZE = 1000
TRUNCATIONS = {}
TRUNCATIONS_IN_ORDER = collections.deque()
next_id = partial(next, itertools.count(1))


def reset_truncations():  # for tests only!
    """Reset truncations"""
    global next_id  # pylint: disable=global-statement,invalid-name
    next_id = itertools.count(1).__next__
    TRUNCATIONS.clear()
    TRUNCATIONS_IN_ORDER.clear()


def prune_truncations():
    """Prune truncations"""
    while len(TRUNCATIONS_IN_ORDER) > MAX_CACHE_SIZE:
        del TRUNCATIONS[TRUNCATIONS_IN_ORDER.popleft()]


def truncate(text):
    """Truncate text"""
    id = 'tr%d' % next_id()  # pylint: disable=redefined-builtin,invalid-name
    TRUNCATIONS[id] = text
    TRUNCATIONS_IN_ORDER.append(id)
    return id


@factory_config(IValueAction)
@dataclass
class ValueAction:
    """Value action"""
    type: str = 'content'
    target: str = None
    class_name: str = None
    title: str = None
    
    def to_dict(self):
        return asdict(self)


@factory_config(IValueResult)
@dataclass
class ValueResult:
    """Value result"""
    label: str = None
    action: IValueAction = None
    
    def to_dict(self, label_only=False):
        if label_only:
            return self.label
        return asdict(self)


def get_rendered_value(value, tid=None, can_link=True, label_only=False):
    if isinstance(value, (list, tuple, set, PersistentList)):
        try:
            result = value.__class__([
                get_rendered_value(item, tid, can_link, label_only)
                for item in value
            ])
        except TypeError:
            result = value.__class__([
                get_rendered_value(item, tid, can_link, label_only).label
                for item in value
            ])
        if label_only:
            result = str(result)
        return result
    if isinstance(value, (dict, PersistentMapping)):
        result = dict({
            f'^{get_rendered_value(key, tid, can_link, label_only=True)}^': get_rendered_value(val, tid, can_link)
            for key, val in sorted(value.items())
            if key is not None
        })
        return result
    result = IValueRenderer(value).render(tid, can_link)
    if label_only:
        if IValueResult.providedBy(result):
            result = result.label
        elif isinstance(result, dict):
            result = result.get('label')
    return result


def create_value(value=None, **kwargs):
    """Create a value result"""
    if isinstance(value, str):
        return create_object(IValueResult, label=value)
    if isinstance(value, (int, float)):
        return create_object(IValueResult, label=str(value))
    if isinstance(value, (list, tuple, set, PersistentList)):
        return value.__class__((
            create_value(item)
            for item in value
        ))
    if isinstance(value, (dict, PersistentMapping)):
        return value.__class__({
            create_value(key): create_value(val)
            for key, val in value.items()
        })
    action = kwargs.pop('action', None)
    if action is not None:
        kwargs['action'] = create_object(IValueAction, **action)
    return create_object(IValueResult, **kwargs)


def extract_value(value):
    """Extract value from a value result"""
    if isinstance(value, (list, tuple, set, PersistentList)):
        return [
            extract_value(item)
            for item in value
        ]
    if isinstance(value, (dict, PersistentMapping)):
        return {
            extract_value(key): extract_value(val)
            for key, val in value.items()
        }
    if IValueResult.providedBy(value):
        return value.label
    return value


@adapter_config(required=Interface,
                provides=IValueRenderer)
class GenericValue:
    """Default value renderer.

    Uses the object's __repr__, truncating if too long.
    """

    def __init__(self, context):
        self.context = context

    if hasattr(object.__repr__, '__func__'):  # pragma: nocover
        # PyPy
        def _same_method(self, a, b):
            return getattr(a, '__func__', None) is b.__func__
    else:
        # CPython
        def _same_method(self, a, b):
            return a is b

    def _has_no_repr(self, obj):
        obj_repr = getattr(obj.__class__, '__repr__', None)
        return any(self._same_method(obj_repr, cls.__repr__)
                   for cls in CLASSES_WITH_BAD_REPR)

    def _repr(self):
        # hook for subclasses
        if self._has_no_repr(self.context):
            # Special-case objects with the default __repr__ (LP#1087138)
            if isinstance(self.context, Persistent):
                return '<%s.%s with oid %s>' % (
                    self.context.__class__.__module__,
                    self.context.__class__.__name__,
                    oid_repr(self.context._p_oid))
        try:
            return repr(self.context)
        except Exception:  # pylint: disable=broad-except
            try:
                return '<unrepresentable %s>' % self.context.__class__.__name__
            except Exception:  # pylint: disable=broad-except
                return '<unrepresentable>'

    def render(self, tid=None, can_link=True, limit=200, label_only=False):  # pylint: disable=unused-argument
        """Value renderer"""
        text = str(self.context) if isinstance(self.context, (str, int, float)) else self._repr()
        if len(text) > limit:
            id = truncate(text[limit:])  # pylint: disable=redefined-builtin,invalid-name
            text = '%s<span id="%s" class="truncated">...</span>' % (
                escape(text[:limit]), id)
        else:
            text = escape(text)
        if not isinstance(self.context, str):
            try:
                n = len(self.context)  # pylint: disable=invalid-name
            except Exception:  # pylint: disable=broad-except
                pass
            else:
                if n == 1:  # this is a crime against i18n, but oh well
                    text += f' ({n} item)'
                else:
                    text += f' ({n} items)'
        return create_value(text)


@adapter_config(required=str,
                provides=IValueRenderer)
class StringValue(GenericValue):
    """String renderer."""

    def __init__(self, context):  # pylint: disable=super-init-not-called
        self.context = context

    def render(self, tid=None, can_link=True, limit=200, threshold=4, label_only=False):  # pylint: disable=arguments-differ
        if self.context.count('\n') <= threshold:
            return GenericValue.render(self, tid, can_link=can_link,
                                       limit=limit)
        if isinstance(self.context, str):
            context = self.context
        else:
            context = self.context.decode('latin-1').encode('ascii', 'backslashreplace')
        return create_value([
            re.sub(r'^[ \t]+',
                   lambda m: '&nbsp;' * len(m.group(0).expandtabs()), line)
            for line in context.splitlines()
        ])


@adapter_config(required=date,
                provides=IValueRenderer)
@adapter_config(required=time,
                provides=IValueRenderer)
@adapter_config(required=datetime,
                provides=IValueRenderer)
class DatetimeValue:
    """Date/time/datetime renderer."""
    
    def __init__(self, context):
        self.context = context
    
    def render(self, tid=None, can_link=True, label_only=False):
        """Value renderer"""
        return create_value(self.context.isoformat())


class IteratorValue:
    """Generic iterator renderer"""

    open_marker = '['
    close_marker = ']'
    
    def __init__(self, context):
        self.context = context

    def render(self, tid=None, can_link=True, threshold=100, label_only=False):
        """Value renderer"""
        return get_rendered_value(self.context, tid, can_link, label_only)

    
@adapter_config(required=list,
                provides=IValueRenderer)
class ListValue(IteratorValue):
    """List renderer"""


@adapter_config(required=tuple,
                provides=IValueRenderer)
class TupleValue(IteratorValue):
    """Tuple renderer"""
    
    open_marker = '('
    close_marker = ')'


@adapter_config(required=set,
                provides=IValueRenderer)
class SetValue(IteratorValue):
    """Set renderer"""
    
    open_marker = '{'
    close_marker = '}'


@adapter_config(required=dict,
                provides=IValueRenderer)
class DictValue:
    """Dict renderer."""

    def __init__(self, context):
        self.context = context

    def render(self, tid=None, can_link=True, threshold=100, label_only=False):
        """Value renderer"""
        return get_rendered_value(self.context, tid, can_link, label_only)


@adapter_config(required=Persistent,
                provides=IValueRenderer)
class PersistentValue:
    """Persistent object renderer.

    Uses __repr__ and makes it a hyperlink to the actual object.
    """

    view_name = '#zodbbrowser'
    delegate_to = GenericValue

    add_action = True

    def __init__(self, context):
        self.context = context

    def render(self, tid=None, can_link=True, label_only=False):
        """Value renderer"""
        obj = self.context
        url = '%s?oid=0x%x' % (self.view_name, u64(self.context._p_oid))  # pylint: disable=protected-access
        if tid is not None:
            url += "&tid=%d" % u64(tid)
            try:
                oldstate = get_object_history(self.context).load_state(tid)  # pylint: disable=assignment-from-no-return
                clone = self.context.__class__.__new__(self.context.__class__)
                clone.__setstate__(oldstate)
                clone._p_oid = self.context._p_oid  # pylint: disable=protected-access
                obj = clone
            except Exception:  # pylint: disable=broad-except
                log.debug('Could not load old state for %s 0x%x',
                          self.context.__class__, u64(self.context._p_oid))  # pylint: disable=protected-access
        result = self.delegate_to(obj).render(tid, label_only=label_only)
        if can_link:
            action = create_object(IValueAction, **{
                'type': 'content',
                'target': escape(url),
                'class_name': 'objlink'
            })
            if self.add_action:
                if IValueResult.providedBy(result):
                    result.action = action
                elif isinstance(result, dict):
                    result['action'] = action
            else:
                result = {
                    'items': result,
                    'action': action
                }
        return result


@adapter_config(required=PersistentMapping,
                provides=IValueRenderer)
class PersistentMappingValue(PersistentValue):
    """Persistent mapping value adapter"""
    delegate_to = DictValue
    add_action = False


@adapter_config(context=PersistentList,
                provides=IValueRenderer)
class PersistentListValue(PersistentValue):
    """Persistent list value adapter"""
    delegate_to = ListValue
    add_action = False


if PersistentMapping is PersistentDict:
    # ZODB 3.9 deprecated PersistentDict and made it an alias for
    # PersistentMapping.  I don't know a clean way to conditionally disable the
    # <adapter> directive in ZCML to avoid conflicting configuration actions,
    # therefore I'll register a decoy adapter registered for a decoy class.
    # This adapter will never get used.

    class DecoyPersistentDict(PersistentMapping):
        """Decoy to avoid ZCML errors while supporting both ZODB 3.8 and 3.9."""

    @adapter_config(required=DecoyPersistentDict,
                    provides=IValueRenderer)
    class PersistentDictValue(PersistentValue):
        """Decoy to avoid ZCML errors while supporting both ZODB 3.8 and 3.9."""
        delegate_to = DictValue
        add_action = False

else:
    @adapter_config(required=PersistentDict,
                    provides=IValueRenderer)
    class PersistentDictValue(PersistentValue):
        """Persistent dict value adapter"""
        delegate_to = DictValue
        add_action = False


@adapter_config(required=ProvidesClass,
                provides=IValueRenderer)
class ProvidesValue(GenericValue):
    """zope.interface.Provides object renderer.

    The __repr__ of zope.interface.Provides is decidedly unhelpful.
    """

    def _repr(self):
        return '<Provides: %s>' % ', '.join(i.__identifier__
                                            for i in self.context._Provides__args[1:])  # pylint: disable=protected-access
