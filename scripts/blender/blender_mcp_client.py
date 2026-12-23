"""直连 Blender MCP socket（默认 9876），绕过 MCP 协议层。

用法：
  python blender_mcp_client.py ping
  python blender_mcp_client.py execute_code "{\"code\": \"print(1)\"}"
"""
import json
import socket
import sys

HOST, PORT = "127.0.0.1", 9876


def call(cmd_type, params=None, timeout=900):
    payload = json.dumps({"type": cmd_type, "params": params or {}}).encode("utf-8")
    sock = socket.create_connection((HOST, PORT), timeout=timeout)
    sock.sendall(payload)
    buf = b""
    while True:
        chunk = sock.recv(65536)
        if not chunk:
            break
        buf += chunk
        try:
            return json.loads(buf.decode("utf-8"))
        except json.JSONDecodeError:
            continue
    sock.close()
    raise RuntimeError("空响应")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "ping"
    if cmd == "run":
        # run <py文件>：从文件读代码，免命令行转义
        with open(sys.argv[2], "r", encoding="utf-8") as fh:
            print(json.dumps(call("execute_code", {"code": fh.read()}), ensure_ascii=False))
        sys.exit(0)
    if cmd == "shot":
        dest = sys.argv[2] if len(sys.argv) > 2 else r"C:\Users\yx-user\AppData\Local\Temp\ink\view.png"
        print(json.dumps(call("get_viewport_screenshot", {"filepath": dest}), ensure_ascii=False))
        sys.exit(0)
    if cmd == "render":
        dest = sys.argv[2] if len(sys.argv) > 2 else r"C:\Users\yx-user\AppData\Local\Temp\ink\render.png"
        code = "\n".join([
            "import bpy",
            "for _s in bpy.data.scenes:",
            "    _s.view_settings.view_transform = 'Standard'",
            "    _s.view_settings.look = 'None'",
            "    _s.view_settings.exposure = 0.0",
            "sc = bpy.context.scene",
            "sc.render.film_transparent = False",
            "sc.render.filepath = " + repr(dest),
            "sc.render.image_settings.file_format = 'PNG'",
            "bpy.ops.render.render(write_still=True)",
            "print('RENDER_DONE', sc.name, sc.view_settings.view_transform)",
        ])
        print(json.dumps(call("execute_code", {"code": code}, timeout=900), ensure_ascii=False))
        sys.exit(0)
    params = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    print(json.dumps(call(cmd, params), ensure_ascii=False))
