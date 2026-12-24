# -*- coding: utf-8 -*-
"""在可见 Blender 里启用 MCP 插件并起 socket 服务（9876）"""
import bpy
import addon_utils

addon_utils.enable("addon", default_set=True, persistent=True)
try:
    with bpy.context.temp_override(scene=bpy.context.scene):
        bpy.ops.blendermcp.start_server()
    print("MCP_SERVER_STARTED")
except Exception as e:
    print("MCP_START_FAIL", e)
